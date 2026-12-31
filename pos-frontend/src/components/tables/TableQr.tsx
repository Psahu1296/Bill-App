import React, { useRef } from "react";
import { MdDownload } from "react-icons/md";
import { QRCodeCanvas } from "qrcode.react";
import { Button, Dialog } from "../ui";
import { customerLink } from "../../constants/links";

interface TableQrProps {
  tableNo: number | string;
  onClose: () => void;
}

/** The code a guest scans to order from the table. */
const TableQr: React.FC<TableQrProps> = ({ tableNo, onClose }) => {
  const qrRef = useRef<HTMLCanvasElement | null>(null);

  const download = () => {
    const canvas = qrRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `table-${tableNo}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <Dialog
      open
      size="sm"
      title={`Table ${tableNo}`}
      subtitle="Scan to order"
      onClose={onClose}
      footer={<Button variant="primary" icon={<MdDownload />} onClick={download}>Download PNG</Button>}
    >
      <div className="flex justify-center">
        {/* A QR code needs black on white. */}
        <div className="rounded-xl bg-white p-3">
          <QRCodeCanvas
            ref={qrRef}
            value={customerLink({ type: "dine-in", table: tableNo })}
            size={180}
            bgColor="#ffffff"
            fgColor="#1a1108"
            level="M"
            includeMargin={false}
          />
        </div>
      </div>
    </Dialog>
  );
};

export default TableQr;
