import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { patientStore } from '@/lib/data/patient-store';
import { writeFile } from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

// 2MB file size limit
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif'
];

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const patientDid = params.id;
    const formData = await request.formData();
    
    // Get file and metadata from form data
    const file = formData.get('file') as File | null;
    const title = formData.get('title') as string;
    const description = formData.get('description') as string || '';
    const documentType = formData.get('type') as string || 'general';
    
    if (!file || !title) {
      return NextResponse.json(
        { error: 'File and title are required' },
        { status: 400 }
      );
    }
    
    // Validate file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only PDF, JPEG, PNG, and GIF are allowed.' },
        { status: 400 }
      );
    }
    
    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 2MB limit' },
        { status: 400 }
      );
    }
    
    // Read file as buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    
    // In a real implementation, you would upload to IPFS here
    // For now, we'll simulate an IPFS CID
    const cid = `ipfs_${uuidv4()}`;
    
    // In a real app, you would save the file to IPFS
    // const cid = await ipfsService.uploadFile(file);
    
    // For demo purposes, save the file locally
    const fileName = `${Date.now()}_${file.name}`;
    const filePath = path.join(process.cwd(), 'uploads', patientDid, fileName);
    await writeFile(filePath, buffer);
    
    // Add document to patient record
    const updatedPatient = await patientStore.addDocument(patientDid, {
      name: title,
      type: documentType,
      size: file.size,
      cid
    });
    
    return NextResponse.json({
      success: true,
      document: updatedPatient.documents.find(d => d.cid === cid)
    });
    
  } catch (error: any) {
    console.error('Error uploading document:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to upload document' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    const patientDid = params.id;
    const patient = await patientStore.findByDID(patientDid);
    
    if (!patient) {
      return NextResponse.json(
        { error: 'Patient not found' },
        { status: 404 }
      );
    }
    
    // In a real app, check if the user has permission to view these documents
    
    return NextResponse.json({
      success: true,
      documents: patient.documents
    });
    
  } catch (error: any) {
    console.error('Error fetching documents:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch documents' },
      { status: 500 }
    );
  }
}
