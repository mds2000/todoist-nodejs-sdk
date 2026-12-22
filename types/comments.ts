import type { ListRequest, PaginationRequest } from './common';

/** Thumbnail as `[url, width, height]`, with the size in pixels. */
export type AttachmentThumbnail = [url: string, width: number, height: number];

/** File attached to a comment. Which fields are present depends on the kind of file. */
export interface FileAttachment {
  fileName?: string | null;
  /** URL of the file. Todoist does not copy or cache external files. */
  fileUrl?: string | null;
  /** Size in bytes. */
  fileSize?: number | null;
  /** MIME type, e.g. `application/pdf`. Todoist uses it to choose the preview. */
  fileType?: string | null;
  /** Kind of resource, e.g. `file`. */
  resourceType?: string | null;
  /** `pending` or `completed`. */
  uploadState?: string | null;
  /** Image URL. Images only. */
  image?: string | null;
  /** Width in pixels. Images only. */
  imageWidth?: number | null;
  /** Height in pixels. Images only. */
  imageHeight?: number | null;
  /** Large thumbnail. Images only. */
  tnL?: AttachmentThumbnail | null;
  /** Medium thumbnail. Images only. */
  tnM?: AttachmentThumbnail | null;
  /** Small thumbnail. Images only. */
  tnS?: AttachmentThumbnail | null;
  /** Duration in seconds. Audio only. */
  fileDuration?: number | null;
}

/** Comment on a task or a project. The API does not say which one, so keep the ID you asked for if you need it. */
export interface Comment {
  id: string;
  /** ID of the user who posted the comment. */
  postedUid: string | null;
  /** Text of the comment. Can contain Markdown. */
  content: string;
  /** `null` when the comment has no attachment. */
  fileAttachment: FileAttachment | null;
  /** IDs of the users notified by the comment. */
  uidsToNotify: string[] | null;
  isDeleted: boolean;
  /** Date and time in ISO 8601 format, e.g. `2025-01-15T10:30:00Z`, or `null` if unknown. */
  postedAt: string | null;
  /** IDs of the users who reacted, by emoji, e.g. `{ '👍': ['1234567'] }`. */
  reactions: Record<string, string[]> | null;
}

/** What a comment belongs to: a task or a project, never both. */
export type CommentParent = { taskId: string; projectId?: undefined } | { projectId: string; taskId?: undefined };

/** Needs exactly one of `taskId` and `projectId`. */
export type GetCommentsRequest = CommentParent & ListRequest;

/** Needs exactly one of `taskId` and `projectId`. */
export type GetCommentsPageRequest = CommentParent & PaginationRequest;

/** Needs exactly one of `taskId` and `projectId`. */
export type CreateCommentRequest = CommentParent & {
  /** Text of the comment, 15,000 characters at most. Can contain Markdown. */
  content: string;
  /** File to attach: one already uploaded to Todoist, or any external URL. */
  attachment?: FileAttachment;
  /** IDs of the users to notify. The API takes numbers here, although it returns IDs as strings everywhere else. */
  uidsToNotify?: number[];
};

export interface UpdateCommentRequest {
  commentId: string;
  /** New text of the comment, 15,000 characters at most. */
  content: string;
}
