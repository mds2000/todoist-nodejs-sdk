import { HttpClient, Method, resources } from '../http';
import { mapUpload } from '../mappers/uploads';
import type { RawUpload, RawUploadForm } from '../raw';
import { TodoistError, type Upload, type UploadFileRequest } from '../types';
import { validateFilters } from '../validation';

/** Returns the file as a `Blob` of the given type. `FormData` only accepts real `Blob` objects. */
const toBlob = (file: UploadFileRequest['file'], type: string | undefined): Blob => {
  if (file instanceof Blob) {
    return type === undefined ? file : new Blob([file], { type });
  }
  if (ArrayBuffer.isView(file)) {
    return new Blob([file as Uint8Array<ArrayBuffer>], { type });
  }
  throw new TodoistError('file must be a Blob or a Uint8Array in uploadFile');
};

export const createUploadsResource = (http: HttpClient) => ({
  /**
   * Uploads a file to Todoist and returns it, ready to be the `attachment` of a comment.
   *
   * Whether uploads are available, and the maximum size of a file, depend on the user's plan, or on the workspace's plan
   * when `projectId` is a workspace project.
   *
   * @example
   * const attachment = await todoist.uploads.uploadFile({
   *   file: await readFile('agenda.pdf'), // from 'node:fs/promises'
   *   fileName: 'agenda.pdf',
   *   fileType: 'application/pdf',
   * });
   * await todoist.comments.createComment({ taskId: 'task-id', content: 'The agenda', attachment });
   *
   * @throws {TodoistError} Without `status` when `file` or `fileName` is missing or not valid, or when the network fails.
   * With `status` when Todoist rejects the upload: 400, 401 (token not valid), 403 or 404.
   */
  uploadFile: async (request: UploadFileRequest): Promise<Upload> => {
    if (!request?.file) {
      throw new TodoistError('file is required to uploadFile');
    }
    if (!request.fileName) {
      throw new TodoistError('fileName is required to uploadFile');
    }
    validateFilters(request, ['projectId'], 'uploadFile');

    const { file, ...fields } = {
      file: toBlob(request.file, request.fileType),
      file_name: request.fileName,
      project_id: request.projectId,
    } satisfies Record<keyof RawUploadForm, unknown>;

    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) form.append(key, value);
    }
    form.append('file', file, request.fileName);

    const response = await http.callTodoistApi<RawUpload>({
      resource: resources.uploads,
      method: Method.Post,
      body: form,
    });
    return mapUpload(response);
  },
  /**
   * Deletes an uploaded file, given the `fileUrl` that `uploadFile` returned. The `fileUrl` of a comment attachment is a
   * different URL. The file must belong to the authenticated user.
   *
   * @throws {TodoistError} Without `status` when `fileUrl` is missing or the network fails. With `status` when Todoist
   * rejects the request: 400, 401 (token not valid), 403 or 404. `errorTag` is `FILE_NOT_FOUND` when the upload cannot be
   * found.
   */
  deleteUpload: async (fileUrl: string): Promise<void> => {
    if (!fileUrl) {
      throw new TodoistError('fileUrl is required to deleteUpload');
    }

    // Unlike other deletions, it responds with 200 and the JSON string "ok".
    await http.callTodoistApi({
      resource: resources.uploads,
      method: Method.Delete,
      query: { file_url: fileUrl },
    });
  },
});
