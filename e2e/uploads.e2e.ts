import type { Upload } from '../index';
import { createProject, expectComplete, expectStatus, onCleanup, tag, todoist } from './helpers';

const { uploads } = todoist;

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('uploads', () => {
  let text: Upload;

  beforeAll(async () => {
    text = await uploads.uploadFile({ file: Buffer.from('hola'), fileName: `${tag} "añó".txt` });
    onCleanup(async () => {
      // Deleting it again gives FILE_NOT_FOUND with 404.
      await uploads.deleteUpload(text.fileUrl);
    });
  });

  it('uploadFile with bytes, and quotes and accents in the name', () => {
    expectComplete(text);
    expect(text).toMatchObject({ fileSize: 4, resourceType: 'file' });
    expect(text.fileUrl).toMatch(/^https:/);
  });

  it('uploadFile with an image, attached to a comment', async () => {
    const project = await createProject('uploads');
    const image = await uploads.uploadFile({
      file: new Blob([Buffer.from(PNG, 'base64')]),
      fileName: `${tag}.png`,
      fileType: 'image/png',
      projectId: project.id,
    });
    onCleanup(() => uploads.deleteUpload(image.fileUrl));
    expect(image).toMatchObject({ fileType: 'image/png', resourceType: 'image', imageWidth: 1, imageHeight: 1 });

    const comment = await todoist.comments.createComment({
      projectId: project.id,
      content: 'image',
      attachment: image,
    });
    // Todoist gives the attachment another URL.
    expect(comment.fileAttachment?.fileUrl).toEqual(expect.any(String));
  });

  it('deleteUpload', async () => {
    await uploads.deleteUpload(text.fileUrl);
    await expectStatus(uploads.deleteUpload(text.fileUrl), 404, 'FILE_NOT_FOUND');
  });
});
