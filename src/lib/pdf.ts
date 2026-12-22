const TEXT_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'application/json',
]);

const SPREADSHEET_MIME_TYPES = new Set([
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export async function extractTextFromFile(file: File): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return extractTextFromPdf(file);
  }

  if (
    SPREADSHEET_MIME_TYPES.has(file.type) ||
    /\.(csv|tsv|xlsx|xls)$/i.test(file.name)
  ) {
    return extractTextFromSpreadsheet(file);
  }

  if (
    TEXT_MIME_TYPES.has(file.type) ||
    /\.(txt|md|json)$/i.test(file.name)
  ) {
    return (await file.text()).trim();
  }

  throw new Error(
    'Upload a PDF, CSV, XLSX, or plain text brief so Spot can process it.',
  );
}

async function extractTextFromPdf(file: File): Promise<string> {
  try {
    const [{ GlobalWorkerOptions, getDocument }, pdfWorkerModule] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    GlobalWorkerOptions.workerSrc = pdfWorkerModule.default;

    const buffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: buffer }).promise;
    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const pageText = textItemsToPageText(textContent.items);

      if (pageText) {
        pages.push(`Page ${pageNumber}\n${pageText}`);
      }
    }

    const content = pages.join('\n\n').trim();

    if (!content) {
      throw new Error(
        'This PDF appears to be image-based, scanned, or locked, so Spot could not extract readable text. Export it as a text-based PDF or paste the brief text directly.',
      );
    }

    return content;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        error.message.includes('image-based') || error.message.includes('readable text')
          ? error.message
          : 'Spot could not read that PDF. Try a text-based PDF export, or paste the brief text directly.',
      );
    }

    throw new Error(
      'Spot could not read that PDF. Try a text-based PDF export, or paste the brief text directly.',
    );
  }
}

async function extractTextFromSpreadsheet(file: File) {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sections: string[] = [];

  workbook.SheetNames.forEach((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
      header: 1,
      blankrows: false,
      defval: '',
    });

    const normalizedRows = rows
      .map((row) =>
        row.map((cell) =>
          typeof cell === 'string' ? cell.trim() : cell == null ? '' : String(cell),
        ),
      )
      .filter((row) => row.some((cell) => cell.length > 0));

    if (!normalizedRows.length) {
      return;
    }

    const header = normalizedRows[0];
    const dataRows = normalizedRows.slice(1, 51);
    const sheetLines = dataRows.map((row, index) => {
      const pairs = header
        .map((column, columnIndex) => {
          const key = column || `Column ${columnIndex + 1}`;
          const value = row[columnIndex] ?? '';
          return value ? `${key}: ${value}` : null;
        })
        .filter((item): item is string => Boolean(item));

      return pairs.length ? `Row ${index + 1}: ${pairs.join(' | ')}` : null;
    });

    const compactSheet = sheetLines.filter((line): line is string => Boolean(line));

    if (compactSheet.length) {
      sections.push(
        [`Sheet: ${sheetName}`, ...compactSheet].join('\n'),
      );
      return;
    }

    sections.push(
      [
        `Sheet: ${sheetName}`,
        ...normalizedRows
          .slice(0, 51)
          .map((row, index) => `Row ${index + 1}: ${row.filter(Boolean).join(' | ')}`),
      ].join('\n'),
    );
  });

  const content = sections.join('\n\n').trim();

  if (!content) {
    throw new Error('The spreadsheet did not contain enough readable brief data to process.');
  }

  return content;
}

function textItemsToPageText(items: Array<unknown>) {
  const positioned = items
    .map((item) => {
      const candidate = item as { str?: string; transform?: number[] };
      const text = typeof candidate.str === 'string' ? normalizePdfText(candidate.str) : '';
      const transform = Array.isArray(candidate.transform) ? candidate.transform : undefined;
      const x = transform?.[4] ?? 0;
      const y = transform?.[5] ?? 0;
      return text ? { text, x, y } : null;
    })
    .filter((item): item is { text: string; x: number; y: number } => Boolean(item));

  if (!positioned.length) {
    return '';
  }

  positioned.sort((a, b) => {
    if (Math.abs(b.y - a.y) > 2) {
      return b.y - a.y;
    }

    return a.x - b.x;
  });

  const lines: Array<{ y: number; segments: Array<{ text: string; x: number }> }> = [];

  positioned.forEach((item) => {
    const lastLine = lines[lines.length - 1];
    if (!lastLine || Math.abs(lastLine.y - item.y) > 3) {
      lines.push({
        y: item.y,
        segments: [{ text: item.text, x: item.x }],
      });
      return;
    }

    lastLine.segments.push({ text: item.text, x: item.x });
  });

  return lines
    .map((line) =>
      line.segments
        .sort((a, b) => a.x - b.x)
        .map((segment) => segment.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .join('\n')
    .trim();
}

function normalizePdfText(text: string) {
  return text
    .replace(/\u0000/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
