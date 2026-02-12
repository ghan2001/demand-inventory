import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const exportToCSV = (data, headers, fileName) => {
    if (!data || !data.length) return;

    // Map headers to display names vs data keys
    const headerDisplayNames = headers.map(h => h.header);
    const headerDataKeys = headers.map(h => h.dataKey);

    const csvRows = [];
    // Add headers
    csvRows.push(headerDisplayNames.join(','));

    // Add data rows
    for (const row of data) {
        const values = headerDataKeys.map(key => {
            const val = row[key] === null || row[key] === undefined ? '' : row[key];
            const escaped = ('' + val).replace(/"/g, '""'); // Proper CSV escaping
            return `"${escaped}"`;
        });
        csvRows.push(values.join(','));
    }

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${fileName}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

export const exportToPDF = (data, columns, fileName, title) => {
    if (!data || !data.length) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // Add Centered Title
    doc.setFontSize(20);
    doc.setTextColor(30, 41, 59); // Sleek slate color
    const titleWidth = doc.getTextWidth(title);
    doc.text(title, (pageWidth - titleWidth) / 2, 22);

    const tableRows = data.map(item => columns.map(col => item[col.dataKey]));
    const tableHeaders = columns.map(col => col.header);

    autoTable(doc, {
        head: [tableHeaders],
        body: tableRows,
        startY: 35,
        theme: 'grid',
        headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        styles: { fontSize: 9, cellPadding: 4, overflow: 'linebreak' },
        margin: { bottom: 25 }, // Space for footer
        didDrawPage: (data) => {
            // Footer
            doc.setFontSize(9);
            doc.setTextColor(100);

            // Bottom Left: Generated Date
            const dateStr = `Generated on: ${new Date().toLocaleString()}`;
            doc.text(dateStr, 14, pageHeight - 10);

            // Bottom Right: Total Records
            const recordsStr = `Total Records: ${data.table.body.length}`;
            const recordsWidth = doc.getTextWidth(recordsStr);
            doc.text(recordsStr, pageWidth - recordsWidth - 14, pageHeight - 10);
        }
    });

    doc.save(`${fileName}.pdf`);
};
