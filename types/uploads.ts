/** Any `Blob`, including a browser `File`. Declared here so that these types need neither the DOM library nor `@types/node`. */
export interface BlobLike {
  readonly size: number;
  readonly type: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface UploadFileRequest {
  /** Contents of the file: a `Blob`, a browser `File`, or bytes (`Uint8Array`, which includes the Node.js `Buffer`). */
  file: BlobLike | Uint8Array;
  /** Name for the uploaded file, with its extension, e.g. `document.pdf`. */
  fileName: string;
  /** MIME type to send with the file, e.g. `application/pdf`. By default, the `type` of the `Blob`; bytes have none. */
  fileType?: string;
  /** When it is a workspace project, the upload limits of that workspace apply instead of those of the user. */
  projectId?: string;
}

/** Uploaded file. Pass it as the `attachment` of `comments.createComment` to attach it to a comment. */
export interface Upload {
  /** URL of the file. Keep it to delete the file with `uploads.deleteUpload`: a comment returns a different URL. */
  fileUrl: string;
  /** Name that Todoist stored. It can differ from the one sent: double quotes come back as `%22`. */
  fileName: string;
  /** Size in bytes. */
  fileSize: number;
  /** MIME type, e.g. `application/pdf`. */
  fileType: string;
  /** Kind of resource that Todoist detected, e.g. `file`. */
  resourceType: string;
  /** Image URL, or `null` when the file is not an image. */
  image: string | null;
  /** Width in pixels, or `null` when the file is not an image. */
  imageWidth: number | null;
  /** Height in pixels, or `null` when the file is not an image. */
  imageHeight: number | null;
  /** Whether Todoist has finished processing the upload. */
  uploadState: 'pending' | 'completed';
}
