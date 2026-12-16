import type { PayloadRequest } from 'payload'

/**
 * Returns what sharp reads of the image a request uploads: its bytes, or the
 * temporary file a large or direct upload is kept in, whose `data` is empty;
 * undefined where no image is being uploaded, as on an edit of the
 * document's other fields.
 */
export const getUploadedImage = (
  file: PayloadRequest['file'],
): Buffer | string | undefined => {
  if (!file?.mimetype?.startsWith('image/')) return undefined
  return file.data?.length ? file.data : file.tempFilePath
}
