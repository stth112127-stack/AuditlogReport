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
-- Table structure for table `user_sessions`
--

DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_sessions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `device_label` varchar(100) DEFAULT NULL,
  `expires_at` datetime(6) NOT NULL,
  `ip_address` varchar(64) DEFAULT NULL,
  `refresh_token` varchar(100) NOT NULL,
  `revoked` bit(1) NOT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `user_email` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK5ou0u1pqftlypbt1wcsbl5hgh` (`refresh_token`)
) ENGINE=InnoDB AUTO_INCREMENT=163 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_sessions`
--

LOCK TABLES `user_sessions` WRITE;
/*!40000 ALTER TABLE `user_sessions` DISABLE KEYS */;
INSERT INTO `user_sessions` VALUES (79,'2026-12-28 04:00:18.426819','Edge on Windows','2027-01-04 04:00:18.425808','127.0.0.1','fd994513c4cfba7eb2d04113fe8c6ae62dbc0a7fc904afc46e5c2324df77c8e1',_binary '\0','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0','mya@gmail.com'),(152,'2026-12-28 15:36:18.305300','Chrome on Windows','2027-01-04 15:36:18.300036','127.0.0.1','5dabf8d4841f4fbdfc220c066bb43c013168d21261686e5c82943e710e48d8ba',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(153,'2026-12-28 15:41:18.324898','Chrome on Windows','2027-01-04 15:41:18.321954','127.0.0.1','aa024769da7137ec5c0c792ffe44378d5f557848d2300885466f88fa0d892fa1',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(154,'2026-12-28 15:46:18.279539','Chrome on Windows','2027-01-04 15:46:18.276544','127.0.0.1','4fa394d7cb454dea19915c11a7bdb0d8345f5e6d7d4915c3de62a678723d0175',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(155,'2026-12-28 15:51:18.288991','Chrome on Windows','2027-01-04 15:51:18.287488','127.0.0.1','5fcce69e0dd0df5e171fbd2714ec0418355b0a80e41c7c17fd71bc4cb7bc9716',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(156,'2026-12-28 15:56:18.292877','Chrome on Windows','2027-01-04 15:56:18.289879','127.0.0.1','fdbfc85c9e98fe10cd64c0c8ffa88bb3f3ca91defc36160a000d266076178fe6',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(157,'2026-12-28 16:01:18.300669','Chrome on Windows','2027-01-04 16:01:18.297672','127.0.0.1','aa073ebf9b12e92f8897ae4b46d4c418ca6460f742de9c1109d87d82947fb72c',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(158,'2026-12-28 16:27:43.797386','Chrome on Windows','2027-01-04 16:27:43.796386','127.0.0.1','61b83d9fe81192a63c1e8479636b7235b80ccf17bb29316ed50158bf97ad3a22',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(159,'2026-12-28 18:13:42.952362','Chrome on Windows','2027-01-04 18:13:42.950845','127.0.0.1','be0e826f23795046e04fad19103bade4371d0b3098afd067ad5189344d1128a5',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(160,'2026-12-28 18:19:18.294280','Chrome on Windows','2027-01-04 18:19:18.291211','127.0.0.1','ba57a2d8c152887282ebe2ed64522013ceb201eeedbc6cf128eff804b17287fe',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(161,'2026-12-28 18:24:18.269262','Chrome on Windows','2027-01-04 18:24:18.265249','127.0.0.1','239b731159f56e3499af9f9e5ec2013a7c49aaca1afab335b0c764308e6bcb3b',_binary '','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com'),(162,'2026-12-28 18:29:18.275008','Chrome on Windows','2027-01-04 18:29:18.272789','127.0.0.1','9b76c5510e6812d2bd8eeba8dd24cb6b069057d9f1a8438e3be61cf98e083d4a',_binary '\0','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36','hla@gmail.com');
/*!40000 ALTER TABLE `user_sessions` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-29  1:00:51
