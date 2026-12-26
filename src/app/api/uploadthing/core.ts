import { createUploadthing, type FileRouter } from "uploadthing/next";
import { verifyAdmin } from "@/lib/auth/verify-admin";

const f = createUploadthing();

export const ourFileRouter = {
  pdfUploader: f({ pdf: { maxFileSize: "128MB", maxFileCount: 1 } })
    .middleware(async ({ req }) => {
      // Only signed-in admins may upload. Throws for everyone else,
      // which rejects the upload before any file is stored.
      await verifyAdmin();
      return { isAllowed: true };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("Upload complete:", file.url);
      return { url: file.url };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
