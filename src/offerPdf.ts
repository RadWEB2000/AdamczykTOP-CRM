import pdfMake from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { logos } from "./Brand";
import type { Proposal, Section } from "./offerContent";

pdfMake.addVirtualFileSystem(fonts);
const ink = "#111635",
  blue = "#3546e5",
  muted = "#555e75";

// Resize only the local brand asset. Proposal text remains selectable in the PDF.
async function wordmark(company: string): Promise<Content> {
  if (company === "Adamczyk.TOP")
    return {
      columns: [
        {
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 26"><path fill="#121527" d="M0 26 15 0h8L8 26z"/><path fill="#3848ed" d="M10 26 25 0h7L17 26z"/><path fill="#9ca4e5" d="M20 26 32 6v20z"/></svg>',
          width: 22,
        },
        {
          text: ["Adamczyk", { text: ".TOP", color: blue }],
          bold: true,
          fontSize: 14,
          margin: [5, 0, 0, 0],
        },
      ],
    };
  if (logos[company]) {
    const image = new Image();
    image.src = logos[company];
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(image.naturalWidth, 480);
    canvas.height = Math.round(
      (canvas.width * image.naturalHeight) / image.naturalWidth,
    );
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    return { image: canvas.toDataURL(), fit: [98, 29] };
  }
  return { text: company, bold: true };
}

function heading(text: string): Content {
  return {
    text,
    headlineLevel: 1,
    color: blue,
    bold: true,
    fontSize: 12.5,
    margin: [0, 14, 0, 4],
  };
}

function section({ heading: title, body }: Section): Content {
  return {
    stack: [
      ...(title ? [heading(title)] : []),
      { text: body, color: "#30384f", margin: [0, title ? 0 : 8, 0, 0] },
    ],
    unbreakable: body.length < 580 && body.split("\n").length < 9,
  };
}

export async function downloadOffer(p: Proposal) {
  const logo = await wordmark(p.company);
  const doc: TDocumentDefinitions = {
    info: { title: p.title, author: p.author || p.company },
    pageSize: "A4",
    pageMargins: [44, 42, 44, 55],
    defaultStyle: { fontSize: 10.5, lineHeight: 1.2, color: ink },
    footer: (page, count) => ({
      margin: [44, 13, 44, 0],
      fontSize: 9,
      color: muted,
      columns: [
        { text: p.company },
        { text: page + " / " + count, alignment: "right" },
      ],
    }),
    pageBreakBefore: (node, query) =>
      node.headlineLevel === 1 && !query.getFollowingNodesOnPage().length,
    content: [
      {
        columns: [
          { stack: [logo] },
          {
            text: p.validity,
            alignment: "right",
            fontSize: 10,
            color: muted,
            margin: [0, 4, 0, 0],
          },
        ],
        margin: [0, 0, 0, 15],
      },
      {
        table: {
          widths: ["*"],
          body: [
            [
              {
                fillColor: ink,
                margin: [15, 13, 15, 12],
                stack: [
                  {
                    text: p.title,
                    bold: true,
                    fontSize: 23,
                    color: "#ffffff",
                    margin: [0, 0, 0, 6],
                  },
                  {
                    text: [
                      { text: p.recipient, bold: true },
                      p.domain ? "   /   " + p.domain : "",
                    ],
                    color: "#d4dcff",
                    fontSize: 12,
                  },
                ],
              },
            ],
          ],
        },
        layout: "noBorders",
      },
      ...p.sections.map(section),
      heading(p.scope),
      ...p.items.map((row): Content => ({
        unbreakable:
          row.description.length < 580 &&
          row.description.split("\n").length < 9,
        stack: [
          {
            columns: [
              { text: row.name, bold: true, width: "*" },
              {
                text: row.amount,
                bold: true,
                alignment: "right",
                width: "auto",
              },
            ],
            columnGap: 12,
            margin: [0, 6, 0, 0],
          },
          ...(row.description
            ? [{ text: row.description, color: "#30384f" }]
            : []),
          { text: row.detail, color: muted, fontSize: 9, margin: [0, 2, 0, 6] },
          {
            canvas: [
              {
                type: "line",
                x1: 0,
                x2: 507,
                y1: 0,
                y2: 0,
                lineWidth: 0.6,
                lineColor: "#dfe3ef",
              },
            ],
          },
        ],
      })),
      {
        margin: [0, 10, 0, 0],
        table: {
          widths: ["*"],
          body: [
            [
              {
                fillColor: "#eff1ff",
                margin: [12, 9, 12, 8],
                stack: [
                  ...p.totals.map(({ label, amount }): Content => ({
                    columns: [
                      { text: label, bold: true },
                      {
                        text: amount,
                        alignment: "right",
                        fontSize: 12,
                        color: blue,
                        bold: true,
                      },
                    ],
                  })),
                  {
                    text: p.tax,
                    alignment: "right",
                    color: muted,
                    fontSize: 8.5,
                  },
                ],
              },
            ],
          ],
        },
        layout: "noBorders",
      },
      ...(p.notes.trim() ? [section({ heading: p.terms, body: p.notes })] : []),
      ...(p.author
        ? [
            {
              text: [{ text: p.author, bold: true }, " · " + p.company],
              margin: [0, 15, 0, 0],
            } satisfies Content,
          ]
        : []),
    ],
  };
  const filename = (p.domain || p.recipient)
    .trim()
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .slice(0, 100);
  await pdfMake.createPdf(doc).download("Oferta-" + filename + ".pdf");
}
