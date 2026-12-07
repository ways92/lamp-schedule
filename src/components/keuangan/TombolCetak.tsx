"use client";

import { Button } from "antd";
import { PrinterOutlined } from "@ant-design/icons";

export default function TombolCetak() {
  return (
    <Button type="primary" shape="round" icon={<PrinterOutlined />} onClick={() => window.print()}>
      Cetak / Simpan PDF
    </Button>
  );
}
