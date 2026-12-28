package com.portal.service;

import java.io.InputStream;
import java.sql.Connection;
import java.util.HashMap;

import javax.sql.DataSource;

import org.springframework.stereotype.Service;

import net.sf.jasperreports.engine.JasperCompileManager;
import net.sf.jasperreports.engine.JasperExportManager;
import net.sf.jasperreports.engine.JasperFillManager;
import net.sf.jasperreports.engine.JasperPrint;
import net.sf.jasperreports.engine.JasperReport;

@Service
public class ReportService {

    private final DataSource dataSource;

    public ReportService(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    public byte[] generateAuditReport() throws Exception {

        try (
            InputStream reportStream =
                getClass().getResourceAsStream(
                    "/reports/security_audit_report.jrxml"
                );

            Connection connection =
                dataSource.getConnection()
        ) {

            if (reportStream == null) {
                throw new IllegalStateException(
                    "Report template not found"
                );
            }

            JasperReport jasperReport =
                JasperCompileManager.compileReport(
                    reportStream
                );

            JasperPrint jasperPrint =
                JasperFillManager.fillReport(
                    jasperReport,
                    new HashMap<String, Object>(),
                    connection
                );

            return JasperExportManager
                .exportReportToPdf(jasperPrint);
        }
    }
}