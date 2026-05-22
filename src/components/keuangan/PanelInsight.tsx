"use client";

import React from "react";
import { Card, Row, Col } from "antd";
import { CheckCircleOutlined, WarningOutlined, InfoCircleOutlined } from "@ant-design/icons";

interface Insight {
  tipe: "warning" | "info" | "success";
  judul: string;
  deskripsi: string;
}

interface PanelInsightProps {
  insights: Insight[];
}

export default function PanelInsight({ insights }: PanelInsightProps) {
  if (insights.length === 0) return null;

  const getStyle = (tipe: string) => {
    switch (tipe) {
      case "success":
        return {
          bg: "bg-emerald-50/80 border-emerald-200",
          icon: <CheckCircleOutlined className="text-emerald-600 text-xl" />,
          text: "text-emerald-800",
          desc: "text-emerald-600",
        };
      case "warning":
        return {
          bg: "bg-amber-50/80 border-amber-200",
          icon: <WarningOutlined className="text-amber-600 text-xl" />,
          text: "text-amber-800",
          desc: "text-amber-600",
        };
      case "info":
      default:
        return {
          bg: "bg-blue-50/80 border-blue-200",
          icon: <InfoCircleOutlined className="text-blue-600 text-xl" />,
          text: "text-blue-800",
          desc: "text-blue-600",
        };
    }
  };

  return (
    <Row gutter={[16, 16]}>
      {insights.map((item, idx) => {
        const style = getStyle(item.tipe);
        return (
          <Col xs={24} md={8} key={idx}>
            <Card
              className={`${style.bg} border backdrop-blur-sm rounded-xl shadow-sm hover:shadow-md transition-all duration-300`}
              bodyStyle={{ padding: "16px" }}
            >
              <div className="flex gap-3 items-start">
                <div className="mt-0.5">{style.icon}</div>
                <div>
                  <h4 className={`${style.text} font-bold text-sm m-0`}>{item.judul}</h4>
                  <p className={`${style.desc} text-xs mt-1 mb-0 leading-relaxed`}>{item.deskripsi}</p>
                </div>
              </div>
            </Card>
          </Col>
        );
      })}
    </Row>
  );
}
