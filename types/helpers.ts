import type { CommentParent, CreateCommentRequest } from './comments';
import type { UploadFileRequest } from './uploads';

/** Needs exactly one of `taskId` and `projectId`. */
export type AttachFileRequest = CommentParent &
  Pick<UploadFileRequest, 'file' | 'fileName' | 'fileType'> &
  Pick<CreateCommentRequest, 'uidsToNotify'> & {
    /** Text of the comment, 15,000 characters at most. Can contain Markdown. By default, `fileName`. */
    content?: string;
  };
