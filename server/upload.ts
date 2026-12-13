import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { Attachment } from '../src/types/index.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: PNG, JPG, WEBP, GIF, PDF, TXT, CSV, DOC, DOCX.'));
    }
  },
});

function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

export async function storeUploadedFile(file: Express.Multer.File): Promise<Attachment> {
  const id = crypto.randomUUID();
  const safeOriginalName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');

  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME!.trim(),
      api_key: process.env.CLOUDINARY_API_KEY!.trim(),
      api_secret: process.env.CLOUDINARY_API_SECRET!.trim(),
      secure: true,
    });

    const uploadResult = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'pulsedesk',
          resource_type: 'auto',
          public_id: id,
        },
        (err, result) => {
          if (err || !result) reject(err || new Error('Cloudinary upload failed'));
          else resolve(result);
        }
      );
      stream.end(file.buffer);
    });

    return {
      id,
      name: safeOriginalName,
      url: uploadResult.secure_url,
      mimeType: file.mimetype,
      size: file.size,
    };
  }

  // Persistent local fallback in /uploads
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const ext = MIME_EXTENSIONS[file.mimetype] || '';
  const storedFilename = `${id}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, storedFilename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }

  fs.writeFileSync(targetPath, file.buffer);

  return {
    id,
    name: safeOriginalName,
    url: `/uploads/${storedFilename}`,
    mimeType: file.mimetype,
    size: file.size,
  };
}
