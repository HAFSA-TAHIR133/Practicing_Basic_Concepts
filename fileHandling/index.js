import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import sharp from 'sharp';
import csv from 'csv-parser';
import xlsx from 'xlsx';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import cloudinary from 'cloudinary';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Create necessary folders
const uploadsDir = 'uploads';
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
if (!fs.existsSync('logs')) fs.mkdirSync('logs');


// MULTER CONFIG (File Upload)

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|pdf|csv|xlsx|xls/;
  if (allowed.test(path.extname(file.originalname).toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type!'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: fileFilter
});

// ROUTES

app.use(cors());
app.use(helmet());
app.use(express.json());

// 1. Simple File Upload
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  res.json({
    success: true,
    message: 'File uploaded successfully',
    filename: req.file.filename,
    path: req.file.path
  });
});

// 2. Image Processing (Resize + Compress)
app.post('/upload-image', upload.single('image'), async (req, res) => {
  try {
    const outputFilename = `processed-${req.file.filename}`;
    const outputPath = path.join(uploadsDir, outputFilename);

    await sharp(req.file.path)
      .resize(800, null, { fit: 'inside' })   // Resize width to 800px
      .jpeg({ quality: 75 })                   // Compress
      .toFile(outputPath);

    res.json({
      success: true,
      message: 'Image processed',
      original: req.file.filename,
      processed: outputFilename
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. CSV Processing
app.post('/upload-csv', upload.single('csvfile'), (req, res) => {
  const results = [];
  fs.createReadStream(req.file.path)
    .pipe(csv())
    .on('data', (data) => results.push(data))
    .on('end', () => {
      res.json({
        success: true,
        totalRows: results.length,
        sample: results.slice(0, 3)
      });
    });
});

// 4. Excel Processing
app.post('/upload-excel', upload.single('excelfile'), (req, res) => {
  const workbook = xlsx.readFile(req.file.path);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = xlsx.utils.sheet_to_json(sheet);

  res.json({
    success: true,
    totalRows: data.length,
    sample: data.slice(0, 3)
  });
});

// 5. Cloudinary Upload (Recommended for Production)


// cloudinary.v2.config({
//   cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
//   api_key: process.env.CLOUDINARY_API_KEY,
//   api_secret: process.env.CLOUDINARY_API_SECRET
// });

// const cloudStorage = new CloudinaryStorage({
//   cloudinary: cloudinary.v2,
//   params: {
//     folder: 'myapp',
//     allowed_formats: ['jpg', 'png', 'pdf', 'csv'],
//     transformation: [{ width: 500, crop: 'limit' }]
//   }
// });

// const uploadCloud = multer({ storage: cloudStorage });

// app.post('/upload-cloud', uploadCloud.single('file'), (req, res) => {
//   res.json({
//     success: true,
//     url: req.file.path,           // Public URL
//     public_id: req.file.filename
//   });
// });

// Start Server
app.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
});