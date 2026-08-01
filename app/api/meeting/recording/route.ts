import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { StorageGateway } from "@/services/storage/gateway/storage-gateway";
import { StorageCategory } from "@/services/storage/gateway/types";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const meetingId = formData.get("meetingId") as string;
    const file = formData.get("file") as File;

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId is required" }, { status: 400 });
    }

    if (!file) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    // 1. Fetch meeting to get organizationId and check authorization
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    if (!meeting.organizationId) {
      return NextResponse.json({ error: "Meeting is not scoped to an organization" }, { status: 400 });
    }

    // 2. Read file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const fileName = file.name || `recording-${Date.now()}.mp4`;

    // 3. Pre-upload file validation
    try {
      StorageGateway.validateUpload(fileName, fileBuffer, "recordings");
    } catch (valErr: any) {
      return NextResponse.json({ error: valErr.message }, { status: 400 });
    }

    // 4. Generate key and upload
    const objectKey = StorageGateway.generateKey(
      meeting.organizationId,
      meetingId,
      "recordings",
      fileName
    );

    const bucketName = process.env.BACKBLAZE_BUCKET_NAME || "bolmeet-recordings";

    let uploadResult;
    try {
      uploadResult = await StorageGateway.getInstance().upload(
        bucketName,
        objectKey,
        fileBuffer,
        file.type || "video/mp4"
      );
    } catch (uploadErr: any) {
      console.error("[Recording API] Backblaze upload failed:", uploadErr);
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    // 5. Save metadata to database (upsert to handle retries without duplicate records)
    const provider = process.env.DEFAULT_STORAGE_PROVIDER || "backblaze";
    
    try {
      const storageObject = await prisma.storageObject.upsert({
        where: { objectKey },
        update: {
          fileSize: file.size,
          mimeType: file.type || "video/mp4",
          fileName,
          provider,
          bucket: bucketName,
          uploadedBy: session.user.id,
        },
        create: {
          organizationId: meeting.organizationId,
          meetingId,
          provider,
          bucket: bucketName,
          objectKey,
          fileName,
          mimeType: file.type || "video/mp4",
          fileSize: file.size,
          category: StorageCategory.RECORDING,
          uploadedBy: session.user.id,
        },
      });

      // 6. Generate URLs (signed URL for security)
      let signedUrl = "";
      try {
        signedUrl = await StorageGateway.getInstance().getSignedUrl(bucketName, objectKey, 3600);
      } catch (signErr) {
        console.warn("[Recording API] Failed to generate signed URL:", signErr);
      }

      return NextResponse.json({
        id: storageObject.id,
        fileName: storageObject.fileName,
        mimeType: storageObject.mimeType,
        fileSize: storageObject.fileSize,
        category: storageObject.category,
        publicUrl: uploadResult.publicUrl,
        signedUrl: signedUrl || uploadResult.publicUrl,
      });
    } catch (dbErr: any) {
      console.error("[Recording API] Database write failed. Rolling back uploaded file:", dbErr);
      
      // Rollback cleanup to prevent orphaned files in Backblaze
      try {
        await StorageGateway.getInstance().delete(bucketName, objectKey);
      } catch (delErr) {
        console.error("[Recording API] Rollback deletion failed:", delErr);
      }

      return NextResponse.json(
        { error: `Database metadata write failed: ${dbErr.message}` },
        { status: 500 }
      );
    }
  } catch (err: any) {
    console.error("[Recording API] Unexpected error:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
