import type { RawUpload } from '../raw';
import type { Upload } from '../types';
import { nullable } from './common';

export const mapUpload = (u: RawUpload): Upload => ({
  fileUrl: u.file_url,
  fileName: u.file_name,
  fileSize: u.file_size,
  fileType: u.file_type,
  resourceType: u.resource_type,
  image: nullable(u.image),
  imageWidth: nullable(u.image_width),
  imageHeight: nullable(u.image_height),
  // Not required in the spec, where the default is `pending`.
  uploadState: u.upload_state ?? 'pending',
});
