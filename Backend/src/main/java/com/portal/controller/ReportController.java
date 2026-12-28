package com.portal.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.portal.service.ReportService;



@RestController
@RequestMapping("/api/superadmin/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(
            ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/audit")
    public ResponseEntity<byte[]> downloadAuditReport()
            throws Exception {

        byte[] pdf =
            reportService.generateAuditReport();

        return ResponseEntity.ok()
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=security_audit_report.pdf"
            )
            .contentType(MediaType.APPLICATION_PDF)
            .body(pdf);
    }
}