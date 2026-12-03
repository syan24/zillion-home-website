/**
 * Public Media is world-readable. With a Blob token, Payload's storage adapter
 * rewrites `url` and each image size `url` to the public Blob CDN on read.
 * The `/api/media/file` route is not registered for ordinary requests, so the
 * browser does not download photographs through the serverless origin.
 *
 * Enquiry files and SWMS files stay on their Payload file routes. Enquiry files
 * are not part of the public library. SWMS PDFs are opened only through the
 * worker token route. The Blob adapter still cannot mark those objects private;
 * the website does not publish their Blob URLs.
 */
export const publicMediaStorage = {
  disablePayloadAccessControl: true as const,
}
