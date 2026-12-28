-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: localhost    Database: rolebase_portal
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `action` varchar(40) NOT NULL,
  `actor_email` varchar(100) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `details` varchar(255) DEFAULT NULL,
  `ip_address` varchar(64) DEFAULT NULL,
  `status_code` int NOT NULL,
  `target` varchar(120) DEFAULT NULL,
  `user_agent` varchar(120) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_created_at` (`created_at`),
  KEY `idx_audit_actor_email` (`actor_email`),
  KEY `idx_audit_action` (`action`),
  KEY `idx_audit_status_code` (`status_code`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_logs`
--

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
INSERT INTO `audit_logs` VALUES (1,'REGISTER','hla@gmail.com','2026-12-27 15:27:09.409889','New account created with role USER','127.0.0.1',201,'/api/auth/register','Chrome on Windows'),(2,'LOGIN_SUCCESS','hla@gmail.com','2026-12-27 15:27:31.464948','Signed in successfully','127.0.0.1',200,'/api/auth/login','Chrome on Windows'),(3,'LOGIN_SUCCESS','demo01@example.com','2026-12-27 22:05:19.000000','Demo successful login','192.0.2.1',200,'/api/auth/login','Chrome'),(4,'LOGIN_FAILED','demo02@example.com','2026-12-27 22:05:19.000000','Demo invalid password','192.0.2.2',401,'/api/auth/login','Firefox'),(5,'ACCESS_DENIED','demo03@example.com','2026-12-27 22:05:19.000000','Demo unauthorized access','192.0.2.3',403,'/api/admin/users','Chrome'),(6,'ACCOUNT_LOCKED','demo04@example.com','2026-12-27 22:05:19.000000','Demo account temporarily locked','192.0.2.4',429,'/api/auth/login','Edge'),(7,'LOGIN_SUCCESS','hla@gmail.com','2026-12-27 15:48:14.410985','Signed in successfully','127.0.0.1',200,'/api/auth/login','Edge on Windows'),(8,'ACCESS_DENIED','hla@gmail.com','2026-12-27 15:48:25.656688','Forbidden attempt on GET /api/admin/dashboard','127.0.0.1',403,'/api/admin/dashboard','Edge on Windows'),(9,'ACCESS_DENIED','hla@gmail.com','2026-12-27 15:48:25.786340','Forbidden attempt on GET /api/admin/dashboard','127.0.0.1',403,'/api/admin/dashboard','Edge on Windows'),(10,'LOGOUT','hla@gmail.com','2026-12-27 16:56:30.437033','Session revoked','127.0.0.1',200,'/api/auth/logout','Edge on Windows'),(11,'REGISTER','mya@gmail.com','2026-12-27 16:57:02.863182','New account created with role SUPERADMIN','127.0.0.1',201,'/api/auth/register','Edge on Windows'),(12,'LOGIN_SUCCESS','mya@gmail.com','2026-12-27 16:57:26.132165','Signed in successfully','127.0.0.1',200,'/api/auth/login','Edge on Windows'),(13,'LOGOUT','mya@gmail.com','2026-12-28 03:19:29.370266','Session revoked','127.0.0.1',200,'/api/auth/logout','Edge on Windows'),(14,'LOGIN_SUCCESS','mya@gmail.com','2026-12-28 03:19:50.414030','Signed in successfully','127.0.0.1',200,'/api/auth/login','Edge on Windows');
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-29  1:00:50
