import PDFDocument from "pdfkit";

import { IOfferMetadata } from "../models/document.model";

function createPdfBuffer(
  build: (doc: InstanceType<typeof PDFDocument>) => void
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    build(doc);
    doc.end();
  });
}

export async function generateOfferLetterPdf(
  candidateName: string,
  metadata: IOfferMetadata
): Promise<Buffer> {
  return createPdfBuffer((doc) => {
    doc.fontSize(20).text("Offer Letter", { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(`Date: ${new Date().toLocaleDateString()}`);
    doc.moveDown();
    doc.text(`Dear ${candidateName},`);
    doc.moveDown();
    doc.text(
      `We are pleased to offer you the position of ${metadata.roleTitle} at ROVE Hire.`
    );
    doc.moveDown();
    doc.text(
      `Compensation: ${metadata.salary.currency} ${metadata.salary.amount.toLocaleString()} per annum.`
    );
    doc.text(`Start Date: ${metadata.startDate}`);
    doc.text(`Reporting Manager: ${metadata.reportingManager}`);
    doc.text(`Work Location: ${metadata.workLocation}`);
    doc.moveDown();
    doc.text(
      "This offer is contingent upon successful completion of background checks and document verification."
    );
    doc.moveDown();
    doc.text("We look forward to welcoming you to the team.");
    doc.moveDown();
    doc.text("Sincerely,");
    doc.text("ROVE Hire HR Team");
  });
}

export async function generateNdaPdf(candidateName: string): Promise<Buffer> {
  return createPdfBuffer((doc) => {
    doc.fontSize(20).text("Non-Disclosure Agreement", { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(`This agreement is entered into by ${candidateName} ("Recipient") and ROVE Hire ("Company").`);
    doc.moveDown();
    doc.text(
      "1. Confidential Information: Recipient agrees to protect all proprietary, technical, and business information disclosed by Company."
    );
    doc.moveDown();
    doc.text(
      "2. Non-Disclosure: Recipient shall not disclose Confidential Information to any third party without prior written consent."
    );
    doc.moveDown();
    doc.text(
      "3. Term: This agreement remains in effect for two (2) years from the date of signing."
    );
    doc.moveDown();
    doc.text(
      "4. Return of Materials: Upon request, Recipient shall return or destroy all confidential materials."
    );
    doc.moveDown();
    doc.text("By accepting employment, Recipient agrees to the terms of this NDA.");
    doc.moveDown();
    doc.text("ROVE Hire HR Team");
  });
}
