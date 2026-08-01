import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { StorageGateway } from "@/services/storage/gateway/storage-gateway";
import { StorageCategory } from "@/services/storage/gateway/types";

/**
 * POST /api/meeting/export
 * Generates and uploads a downloadable meeting export (markdown, pdf, docx).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const { meetingId, format } = body;

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
    }

    if (!format || !["pdf", "docx", "markdown"].includes(format)) {
      return NextResponse.json({ error: "Valid format ('pdf', 'docx', 'markdown') is required" }, { status: 400 });
    }

    // 1. Fetch meeting and verify authorization
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: {
        host: { select: { name: true, email: true } },
      },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    if (!meeting.organizationId) {
      return NextResponse.json({ error: "Meeting is not scoped to an organization" }, { status: 400 });
    }

    // Authorization: User must be meeting host or member of the organization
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
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden: You do not have access to this meeting workspace" }, { status: 403 });
    }

    // 2. Fetch AI assets from PostgreSQL (AI report, decisions, tasks)
    const report = await prisma.meetingReport.findUnique({
      where: { meetingId },
    });

    const decisions = await prisma.decision.findMany({
      where: { meetingId },
      orderBy: { createdAt: "asc" },
    });

    const tasks = await prisma.task.findMany({
      where: { meetingId },
      orderBy: { createdAt: "asc" },
    });

    const summaryText = report?.summary || "No meeting summary report generated yet.";

    // 3. Format the document content
    const titleClean = meeting.title.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase();
    const extension = format === "markdown" ? "md" : format;
    const fileName = `${titleClean}-summary-${Date.now()}.${extension}`;

    let fileContent = "";
    let mimeType = "text/plain";

    if (format === "markdown") {
      mimeType = "text/markdown";
      fileContent = `# Meeting Report: ${meeting.title}\r\n` +
        `Date: ${meeting.createdAt.toISOString()}\r\n` +
        `Host: ${meeting.host.name || "Unknown"}\r\n\r\n` +
        `## AI Summary\r\n` +
        `${summaryText.replace(/\n/g, "\r\n")}\r\n\r\n` +
        `## Decisions Made\r\n` +
        (decisions.length === 0 ? "* No confirmed decisions recorded." : decisions.map((d) => `- ${d.content}`).join("\r\n")) + `\r\n\r\n` +
        `## Tasks & Action Items\r\n` +
        (tasks.length === 0 ? "* No tasks assigned." : tasks.map((t) => `- [ ] **${t.title}** (Assigned to: ${t.assignedTo || "Unassigned"}, Deadline: ${t.deadline || "None"})`).join("\r\n")) + `\r\n`;
    } else if (format === "pdf") {
      mimeType = "application/pdf";
      
      const pdfLines: string[] = [];
      pdfLines.push(`BT`);
      pdfLines.push(`/F1 16 Tf`);
      pdfLines.push(`72 780 Td`);
      pdfLines.push(`(Meeting Export: ${meeting.title.replace(/[()]/g, "")}) Tj`);
      pdfLines.push(`/F1 10 Tf`);
      pdfLines.push(`0 -30 Td`);
      pdfLines.push(`(Date: ${meeting.createdAt.toISOString()}) Tj`);
      pdfLines.push(`0 -20 Td`);
      pdfLines.push(`(Host: ${meeting.host.name || "Unknown"}) Tj`);
      pdfLines.push(`0 -30 Td`);
      pdfLines.push(`(AI Summary:) Tj`);
      pdfLines.push(`0 -15 Td`);
      
      const summaryLines = summaryText.split("\n");
      for (const line of summaryLines) {
        if (line.trim().length > 0) {
          const escapedLine = line.replace(/[()]/g, "");
          const chunks = escapedLine.match(/.{1,75}/g) || [escapedLine];
          for (const chunk of chunks) {
            pdfLines.push(`(${chunk}) Tj`);
            pdfLines.push(`0 -15 Td`);
          }
        } else {
          pdfLines.push(`0 -10 Td`);
        }
      }
      
      pdfLines.push(`0 -15 Td`);
      pdfLines.push(`(Decisions Made:) Tj`);
      pdfLines.push(`0 -15 Td`);
      if (decisions.length === 0) {
        pdfLines.push(`(- No confirmed decisions recorded.) Tj`);
        pdfLines.push(`0 -15 Td`);
      } else {
        for (const d of decisions) {
          const escapedD = d.content.replace(/[()]/g, "");
          pdfLines.push(`(- ${escapedD}) Tj`);
          pdfLines.push(`0 -15 Td`);
        }
      }

      pdfLines.push(`0 -15 Td`);
      pdfLines.push(`(Tasks & Action Items:) Tj`);
      pdfLines.push(`0 -15 Td`);
      if (tasks.length === 0) {
        pdfLines.push(`(- No tasks assigned.) Tj`);
        pdfLines.push(`0 -15 Td`);
      } else {
        for (const t of tasks) {
          const escapedTitle = t.title.replace(/[()]/g, "");
          const assigned = t.assignedTo || "Unassigned";
          pdfLines.push(`(- [ ] ${escapedTitle} [Assigned to: ${assigned}]) Tj`);
          pdfLines.push(`0 -15 Td`);
        }
      }
      
      pdfLines.push(`ET`);
      const streamContent = pdfLines.join("\n");
      const streamLength = Buffer.byteLength(streamContent, "utf-8");

      fileContent = `%PDF-1.4
%
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 595.275 841.889] /Contents 5 0 R >>
endobj
4 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
5 0 obj
<< /Length ${streamLength} >>
stream
${streamContent}
endstream
endobj
xref
0 6
0000000000 65535 f 
0000000018 00000 n 
0000000067 00000 n 
0000000124 00000 n 
0000000277 00000 n 
0000000346 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
${346 + streamLength + 20}
%%EOF`;
    } else {
      // DOCX - formatted HTML-based document openable natively in MS Word and WordPad
      mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      fileContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <title>Meeting Report: ${meeting.title}</title>
  <style>
    body { font-family: Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #333333; }
    h1 { font-size: 18pt; color: #111827; margin-bottom: 5px; }
    h2 { font-size: 14pt; color: #374151; border-bottom: 1px solid #E5E7EB; padding-bottom: 3px; margin-top: 20px; }
    p { margin: 0 0 10px 0; }
    ul { padding-left: 20px; margin-top: 5px; }
    li { margin-bottom: 5px; }
  </style>
</head>
<body>
  <h1>Meeting Report: ${meeting.title}</h1>
  <p><strong>Date:</strong> ${meeting.createdAt.toISOString()}</p>
  <p><strong>Host:</strong> ${meeting.host.name || "Unknown"}</p>
  
  <h2>AI Summary</h2>
  <p>${summaryText.replace(/\n/g, "<br/>")}</p>
  
  <h2>Decisions Made</h2>
  ${decisions.length === 0 ? "<p>No confirmed decisions recorded.</p>" : `<ul>${decisions.map(d => `<li>${d.content}</li>`).join("")}</ul>`}
  
  <h2>Tasks & Action Items</h2>
  ${tasks.length === 0 ? "<p>No tasks assigned.</p>" : `<ul>${tasks.map(t => `<li><strong>${t.title}</strong> (Assigned to: ${t.assignedTo || "Unassigned"}, Deadline: ${t.deadline || "None"})</li>`).join("")}</ul>`}
</body>
</html>`;
    }

    const fileBuffer = Buffer.from(fileContent, "utf-8");

    // 4. Pre-upload file validation
    try {
      StorageGateway.validateUpload(fileName, fileBuffer, "exports");
    } catch (valErr: any) {
      return NextResponse.json({ error: valErr.message }, { status: 400 });
    }

    // 5. Generate key and upload
    const objectKey = StorageGateway.generateKey(
      meeting.organizationId,
      meetingId,
      "exports",
      fileName
    );

    const bucketName = process.env.BACKBLAZE_BUCKET_NAME || "bolmeet-exports";

    let uploadResult;
    try {
      uploadResult = await StorageGateway.getInstance().upload(
        bucketName,
        objectKey,
        fileBuffer,
        mimeType
      );
    } catch (uploadErr: any) {
      console.error("[Export API] Backblaze upload failed:", uploadErr);
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    // 6. Store metadata in PostgreSQL (Upsert to prevent duplicates on regeneration)
    const provider = process.env.DEFAULT_STORAGE_PROVIDER || "backblaze";
    
    try {
      const storageObject = await prisma.storageObject.upsert({
        where: { objectKey },
        update: {
          fileSize: fileBuffer.length,
          mimeType,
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
          mimeType,
          fileSize: fileBuffer.length,
          category: StorageCategory.EXPORT,
          uploadedBy: userId,
        },
      });

      // 7. Generate signed URL
      let signedUrl = "";
      try {
        signedUrl = await StorageGateway.getInstance().getSignedUrl(bucketName, objectKey, 3600);
      } catch (signErr) {
        console.warn("[Export API] Failed to generate signed URL:", signErr);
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
      console.error("[Export API] Database write failed. Rolling back uploaded file:", dbErr);
      
      // Rollback cleanup to prevent orphaned files in Backblaze
      try {
        await StorageGateway.getInstance().delete(bucketName, objectKey);
      } catch (delErr) {
        console.error("[Export API] Rollback deletion failed:", delErr);
      }

      return NextResponse.json(
        { error: `Database metadata write failed: ${dbErr.message}` },
        { status: 500 }
      );
    }
  } catch (err: any) {
    console.error("[Export API POST] Unexpected error:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/meeting/export
 * Lists all generated exports for a meeting, providing signed URLs.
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

    // Authorization: User must be meeting host or member of the organization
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
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden: You do not have access to this meeting workspace" }, { status: 403 });
    }

    // 2. Query all exports for this meeting
    const exportsList = await prisma.storageObject.findMany({
      where: {
        meetingId,
        category: StorageCategory.EXPORT,
      },
      orderBy: { createdAt: "desc" },
    });

    // 3. Generate secure signed URLs
    const responseList = await Promise.all(
      exportsList.map(async (exp) => {
        let signedUrl = "";
        try {
          signedUrl = await StorageGateway.getInstance().getSignedUrl(exp.bucket, exp.objectKey, 3600);
        } catch (signErr) {
          console.warn(`[Export API GET] Failed to sign URL for key ${exp.objectKey}:`, signErr);
        }

        const publicUrl = StorageGateway.getInstance().getPublicUrl(exp.bucket, exp.objectKey);

        return {
          id: exp.id,
          fileName: exp.fileName,
          mimeType: exp.mimeType,
          fileSize: exp.fileSize,
          category: exp.category,
          publicUrl,
          signedUrl: signedUrl || publicUrl,
          createdAt: exp.createdAt.toISOString(),
        };
      })
    );

    return NextResponse.json(responseList);
  } catch (err: any) {
    console.error("[Export API GET] Unexpected error:", err);
    return NextResponse.json(
      { error: err.message || "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
