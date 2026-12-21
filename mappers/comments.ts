import type { Comment, FileAttachment } from '../types';
import type { RawComment, RawFileAttachment } from '../raw';
import { nullable } from './common';

const mapFileAttachment = (a: RawFileAttachment): FileAttachment => ({
  fileName: a.file_name,
  fileUrl: a.file_url,
  fileSize: a.file_size,
  fileType: a.file_type,
  resourceType: a.resource_type,
  uploadState: a.upload_state,
  image: a.image,
  imageWidth: a.image_width,
  imageHeight: a.image_height,
  tnL: a.tn_l,
  tnM: a.tn_m,
  tnS: a.tn_s,
  fileDuration: a.file_duration,
});

/** Public attachment to its wire format. `undefined` fields are omitted when the body is serialized. */
export const toRawFileAttachment = (a: FileAttachment): RawFileAttachment => ({
  file_name: a.fileName,
  file_url: a.fileUrl,
  file_size: a.fileSize,
  file_type: a.fileType,
  resource_type: a.resourceType,
  upload_state: a.uploadState,
  image: a.image,
  image_width: a.imageWidth,
  image_height: a.imageHeight,
  tn_l: a.tnL,
  tn_m: a.tnM,
  tn_s: a.tnS,
  file_duration: a.fileDuration,
});

export const mapComment = (c: RawComment): Comment => ({
  id: c.id,
  postedUid: nullable(c.posted_uid),
  content: c.content,
  fileAttachment: c.file_attachment ? mapFileAttachment(c.file_attachment as RawFileAttachment) : null,
  uidsToNotify: nullable(c.uids_to_notify),
  isDeleted: Boolean(c.is_deleted),
  postedAt: nullable(c.posted_at),
  reactions: nullable(c.reactions),
});
