
// Cloudinary is optional - only import if available
let cloudinary: any = null;
try {
  cloudinary = require('cloudinary').v2;
} catch (error) {
  console.log('Cloudinary not available - using local storage fallback');
}

if (process.env.CLOUDINARY_URL && cloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

export const uploadToCloudinary = async (filePath: string) => {
  if (!process.env.CLOUDINARY_URL || !cloudinary) {
    return null; // Fallback to local storage
  }
  
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'wedding-photos',
      transformation: [
        { width: 1200, height: 1200, crop: 'limit' },
        { quality: 'auto' }
      ]
    });
    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload failed:', error);
    return null;
  }
};
