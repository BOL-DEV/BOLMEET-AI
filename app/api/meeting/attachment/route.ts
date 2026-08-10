import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { StorageGateway } from "@/services/storage/gateway/storage-gateway";
import { StorageCategory } from "@/services/storage/gateway/types";

/**
 * POST /api/meeting/attachment
 * Uploads a file attachment linked to a meeting room.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const formData = await req.formData();
    const meetingId = formData.get("meetingId") as string;
    const file = formData.get("file") as File;

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId is required" }, { status: 400 });
    }

    if (!file) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    // 1. Fetch meeting & verify host/membership permissions (Authorization check)
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    if (!meeting.organizationId) {
      return NextResponse.json({ error: "Meeting is not scoped to an organization" }, { status: 400 });
    }

    // Authorization: User must be meeting host, or member of the organization (or admin for private meetings)
    let isAuthorized = meeting.hostId === userId;
    if (!isAuthorized) {
      const membership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: meeting.organizationId,
          },
        },
      });
      if (membership) {
        if (!meeting.isPrivate) {
          isAuthorized = true;
        } else if (membership.role === "ADMIN") {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden: Access denied to private meeting attachments workspace" }, { status: 403 });
    }

    // 2. Read file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const fileName = file.name || `attachment-${Date.now()}`;

    // 3. Pre-upload file validation
    try {
      StorageGateway.validateUpload(fileName, fileBuffer, "attachments");
    } catch (valErr: any) {
      return NextResponse.json({ error: valErr.message }, { status: 400 });
    }

    // 4. Generate key and upload
    const objectKey = StorageGateway.generateKey(
      meeting.organizationId,
      meetingId,
      "attachments",
      fileName
    );

    const bucketName = process.env.BACKBLAZE_BUCKET_NAME || "bolmeet-attachments";

    let uploadResult;
    try {
      uploadResult = await StorageGateway.getInstance().upload(
        bucketName,
        objectKey,
        fileBuffer,
        file.type || "application/octet-stream"
      );
    } catch (uploadErr: any) {
      console.error("[Attachment API] Backblaze upload failed:", uploadErr);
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
          mimeType: file.type || "application/octet-stream",
          fileName,
          provider,
          bucket: bucketName,
          uploadedBy: userId,
        },
        create: {
          organizationId: meeting.organizationId,
          meetingId,
          provider,
          bucket: bucketName,
          objectKey,
          fileName,
          mimeType: file.type || "application/octet-stream",
          fileSize: file.size,
          category: StorageCategory.ATTACHMENT,
          uploadedBy: userId,
        },
      });

      // 6. Generate URLs (signed URL for security)
      let signedUrl = "";
      try {
        signedUrl = await StorageGateway.getInstance().getSignedUrl(bucketName, objectKey, 3600);
      } catch (signErr) {
        console.warn("[Attachment API] Failed to generate signed URL:", signErr);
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
      console.error("[Attachment API] Database write failed. Rolling back uploaded file:", dbErr);

      // Rollback cleanup to prevent orphaned files in Backblaze
      try {
        await StorageGateway.getInstance().delete(bucketName, objectKey);
      } catch (delErr) {
        console.error("[Attachment API] Rollback deletion failed:", delErr);
      }

      return NextResponse.json(
        { error: `Database metadata write failed: ${dbErr.message}` },
        { status: 500 }
      );
    }
  } catch (err: any) {
    console.error("[Attachment API POST] Unexpected error:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/meeting/attachment
 * Lists all attachments for a meeting, providing secure signed URLs.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const meetingId = searchParams.get("meetingId");

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
    }

    // 1. Fetch meeting & verify host/membership permissions (Authorization check)
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    if (!meeting.organizationId) {
      return NextResponse.json({ error: "Meeting is not scoped to an organization" }, { status: 400 });
    }

    // Authorization: User must be meeting host, or member of the organization (or admin for private meetings)
    let isAuthorized = meeting.hostId === userId;
    if (!isAuthorized) {
      const membership = await prisma.membership.findUnique({
        where: {
          userId_organizationId: {
            userId,
            organizationId: meeting.organizationId,
          },
        },
      });
      if (membership) {
        if (!meeting.isPrivate) {
          isAuthorized = true;
        } else if (membership.role === "ADMIN") {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden: Access denied to private meeting attachments workspace" }, { status: 403 });
    }

    // 2. Query all attachments for this meeting
    const attachments = await prisma.storageObject.findMany({
      where: {
        meetingId,
        category: StorageCategory.ATTACHMENT,
      },
      orderBy: { createdAt: "desc" },
    });

    // 3. Generate secure signed URLs for each attachment
    const responseList = await Promise.all(
      attachments.map(async (att) => {
        let signedUrl = "";
        try {
          signedUrl = await StorageGateway.getInstance().getSignedUrl(att.bucket, att.objectKey, 3600);
        } catch (signErr) {
          console.warn(`[Attachment API GET] Failed to sign URL for key ${att.objectKey}:`, signErr);
        }

        const publicUrl = StorageGateway.getInstance().getPublicUrl(att.bucket, att.objectKey);

        return {
          id: att.id,
          fileName: att.fileName,
          mimeType: att.mimeType,
          fileSize: att.fileSize,
          category: att.category,
          publicUrl,
          signedUrl: signedUrl || publicUrl,
          createdAt: att.createdAt.toISOString(),
        };
      })
    );

    return NextResponse.json(responseList);
  } catch (err: any) {
    console.error("[Attachment API GET] Unexpected error:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
