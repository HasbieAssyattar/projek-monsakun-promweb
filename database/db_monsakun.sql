-- MySQL dump 10.13  Distrib 8.4.3, for Win64 (x86_64)
--
-- Host: localhost    Database: db_monsakun
-- ------------------------------------------------------
-- Server version	8.4.3

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `db_monsakun`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `db_monsakun` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `db_monsakun`;

--
-- Table structure for table `cards`
--

DROP TABLE IF EXISTS `cards`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cards` (
  `id` int NOT NULL AUTO_INCREMENT,
  `level_id` int NOT NULL,
  `question_id` int DEFAULT NULL,
  `sentence_text` text NOT NULL,
  `card_role` enum('INITIAL','CHANGE','QUESTION') NOT NULL,
  `object_name` varchar(50) NOT NULL,
  `quantity` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `level_id` (`level_id`),
  KEY `idx_cards_question` (`question_id`),
  CONSTRAINT `cards_ibfk_1` FOREIGN KEY (`level_id`) REFERENCES `levels` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=82 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cards`
--

LOCK TABLES `cards` WRITE;
/*!40000 ALTER TABLE `cards` DISABLE KEYS */;
INSERT INTO `cards` VALUES (10,1,2,'Siti memiliki 2 buah jeruk.','INITIAL','jeruk',2),(11,1,2,'Ibu memberi Siti 5 buah jeruk lagi.','CHANGE','jeruk',5),(12,1,2,'Berapa jumlah jeruk Siti sekarang?','QUESTION','jeruk',NULL),(13,1,2,'Siti memiliki 5 buah jeruk.','INITIAL','jeruk',5),(14,1,2,'Ibu memberi Siti 2 buah jeruk lagi.','CHANGE','jeruk',2),(15,1,2,'Ibu membeli 5 buah mangga.','CHANGE','mangga',5),(16,1,3,'Di meja ada 4 buah pensil.','INITIAL','pensil',4),(17,1,3,'Dina meletakkan 3 buah pensil lagi di meja.','CHANGE','pensil',3),(18,1,3,'Berapa jumlah pensil di meja sekarang?','QUESTION','pensil',NULL),(19,1,3,'Di meja ada 3 buah pensil.','INITIAL','pensil',3),(20,1,3,'Dina meletakkan 4 buah pensil lagi di meja.','CHANGE','pensil',4),(21,1,3,'Dina meletakkan 3 buah penghapus lagi di meja.','CHANGE','penghapus',3),(22,1,4,'Rudi mempunyai 5 butir kelereng.','INITIAL','kelereng',5),(23,1,4,'Tono memberi Rudi 2 butir kelereng lagi.','CHANGE','kelereng',2),(24,1,4,'Berapa jumlah kelereng Rudi sekarang?','QUESTION','kelereng',NULL),(25,1,4,'Rudi mempunyai 2 butir kelereng.','INITIAL','kelereng',2),(26,1,4,'Tono memberi Rudi 5 butir kelereng lagi.','CHANGE','kelereng',5),(27,1,4,'Tono memberi Rudi 2 buah bola lagi.','CHANGE','bola',2),(28,1,5,'Di taman ada 3 ekor kupu-kupu.','INITIAL','kupu-kupu',3),(29,1,5,'Datang lagi 5 ekor kupu-kupu ke taman.','CHANGE','kupu-kupu',5),(30,1,5,'Berapa jumlah kupu-kupu di taman sekarang?','QUESTION','kupu-kupu',NULL),(31,1,5,'Di taman ada 5 ekor kupu-kupu.','INITIAL','kupu-kupu',5),(32,1,5,'Datang lagi 3 ekor kupu-kupu ke taman.','CHANGE','kupu-kupu',3),(33,1,5,'Datang lagi 5 ekor burung ke taman.','CHANGE','burung',5),(34,1,6,'Lina memiliki 6 buah buku cerita.','INITIAL','buku',6),(35,1,6,'Ayah membelikan Lina 2 buah buku cerita lagi.','CHANGE','buku',2),(36,1,6,'Berapa jumlah buku cerita Lina sekarang?','QUESTION','buku',NULL),(37,1,6,'Lina memiliki 2 buah buku cerita.','INITIAL','buku',2),(38,1,6,'Ayah membelikan Lina 6 buah buku cerita lagi.','CHANGE','buku',6),(39,1,6,'Ayah membelikan Lina 2 buah tas lagi.','CHANGE','tas',2),(40,1,7,'Di keranjang ada 4 buah pisang.','INITIAL','pisang',4),(41,1,7,'Kakak memasukkan 5 buah pisang lagi ke keranjang.','CHANGE','pisang',5),(42,1,7,'Berapa jumlah pisang di keranjang sekarang?','QUESTION','pisang',NULL),(43,1,7,'Di keranjang ada 5 buah pisang.','INITIAL','pisang',5),(44,1,7,'Kakak memasukkan 4 buah pisang lagi ke keranjang.','CHANGE','pisang',4),(45,1,7,'Kakak memasukkan 5 buah jambu lagi ke keranjang.','CHANGE','jambu',5),(46,1,8,'Di kolam ada 7 ekor ikan mas.','INITIAL','ikan',7),(47,1,8,'Paman memasukkan 2 ekor ikan mas lagi ke kolam.','CHANGE','ikan',2),(48,1,8,'Berapa jumlah ikan mas di kolam sekarang?','QUESTION','ikan',NULL),(49,1,8,'Di kolam ada 2 ekor ikan mas.','INITIAL','ikan',2),(50,1,8,'Paman memasukkan 7 ekor ikan mas lagi ke kolam.','CHANGE','ikan',7),(51,1,8,'Paman memasukkan 2 ekor katak lagi ke kolam.','CHANGE','katak',2),(52,1,9,'Nadia mempunyai 6 tangkai bunga mawar.','INITIAL','bunga',6),(53,1,9,'Bibi memberi Nadia 4 tangkai bunga mawar lagi.','CHANGE','bunga',4),(54,1,9,'Berapa jumlah bunga mawar Nadia sekarang?','QUESTION','bunga',NULL),(55,1,9,'Nadia mempunyai 4 tangkai bunga mawar.','INITIAL','bunga',4),(56,1,9,'Bibi memberi Nadia 6 tangkai bunga mawar lagi.','CHANGE','bunga',6),(57,1,9,'Bibi memberi Nadia 4 lembar daun lagi.','CHANGE','daun',4),(58,1,10,'Di piring ada 5 potong kue bolu.','INITIAL','kue',5),(59,1,10,'Ibu menaruh 5 potong kue bolu lagi di piring.','CHANGE','kue',5),(60,1,10,'Berapa jumlah kue bolu di piring sekarang?','QUESTION','kue',NULL),(61,1,10,'Di piring ada 3 potong kue bolu.','INITIAL','kue',3),(62,1,10,'Ibu menaruh 4 potong kue bolu lagi di piring.','CHANGE','kue',4),(63,1,10,'Ibu menaruh 5 potong roti lagi di piring.','CHANGE','roti',5),(64,3,11,'12321','INITIAL','3123',13),(65,3,11,'312312','CHANGE','312',32),(66,3,11,'3312312','QUESTION','3123',NULL),(67,1,1,'Ani memiliki 3 buah apel.','INITIAL','apel',3),(68,1,1,'Budi memberi Ani 4 buah apel lagi.','CHANGE','apel',4),(69,1,1,'Berapa jumlah apel Ani sekarang?','QUESTION','apel',NULL),(70,1,1,'Ani memiliki 4 buah apel.','INITIAL','apel',4),(71,1,1,'Budi memberi Ani 3 buah apel lagi.','CHANGE','apel',3),(72,1,1,'Siti memiliki 3 buah jeruk.','INITIAL','jeruk',3),(73,4,12,'dwadwa','INITIAL','dwada',213),(74,4,12,'dawdaw','CHANGE','dad',213),(75,4,12,'dwadaw','QUESTION','dwadwa',NULL);
/*!40000 ALTER TABLE `cards` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `class_members`
--

DROP TABLE IF EXISTS `class_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `class_members` (
  `id` int NOT NULL AUTO_INCREMENT,
  `class_id` int NOT NULL,
  `student_id` int NOT NULL,
  `joined_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_class_student` (`class_id`,`student_id`),
  KEY `idx_cm_student` (`student_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `class_members`
--

LOCK TABLES `class_members` WRITE;
/*!40000 ALTER TABLE `class_members` DISABLE KEYS */;
INSERT INTO `class_members` VALUES (1,2,1,'2026-11-28 15:34:52'),(2,1,1,'2026-11-28 17:09:24');
/*!40000 ALTER TABLE `class_members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `classes`
--

DROP TABLE IF EXISTS `classes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `classes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `teacher_id` int NOT NULL,
  `name` varchar(100) NOT NULL,
  `join_code` varchar(12) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `join_code` (`join_code`),
  KEY `idx_classes_teacher` (`teacher_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `classes`
--

LOCK TABLES `classes` WRITE;
/*!40000 ALTER TABLE `classes` DISABLE KEYS */;
INSERT INTO `classes` VALUES (1,3,'Kelas 1A','MONSA1','2026-11-28 15:34:02'),(2,2,'Kelas 2B','A3C34P','2026-11-28 15:34:41');
/*!40000 ALTER TABLE `classes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `levels`
--

DROP TABLE IF EXISTS `levels`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `levels` (
  `id` int NOT NULL AUTO_INCREMENT,
  `level_number` int NOT NULL,
  `title` varchar(150) NOT NULL,
  `instruction` text,
  `target_equation` varchar(50) NOT NULL,
  `created_by` int DEFAULT NULL,
  `class_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_levels_created_by` (`created_by`),
  KEY `idx_levels_class_id` (`class_id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `levels`
--

LOCK TABLES `levels` WRITE;
/*!40000 ALTER TABLE `levels` DISABLE KEYS */;
INSERT INTO `levels` VALUES (1,1,'Cerita Penjumlahan Dasar','Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','3 + 4 = 7',NULL,NULL),(3,2,'awd','Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','1',NULL,NULL),(4,3,'awd','Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','32313',3,NULL);
/*!40000 ALTER TABLE `levels` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `questions`
--

DROP TABLE IF EXISTS `questions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `questions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `level_id` int NOT NULL,
  `question_number` int NOT NULL,
  `instruction` text NOT NULL,
  `target_equation` varchar(50) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_questions_level` (`level_id`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `questions`
--

LOCK TABLES `questions` WRITE;
/*!40000 ALTER TABLE `questions` DISABLE KEYS */;
INSERT INTO `questions` VALUES (1,1,1,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','3 + 4 = 7'),(2,1,2,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','2 + 5 = 7'),(3,1,3,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','4 + 3 = 7'),(4,1,4,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','5 + 2 = 7'),(5,1,5,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','3 + 5 = 8'),(6,1,6,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','6 + 2 = 8'),(7,1,7,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','4 + 5 = 9'),(8,1,8,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','7 + 2 = 9'),(9,1,9,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','6 + 4 = 10'),(10,1,10,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','5 + 5 = 10'),(11,3,1,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','1'),(12,4,1,'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.','32313');
/*!40000 ALTER TABLE `questions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_progress`
--

DROP TABLE IF EXISTS `user_progress`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_progress` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `level_id` int NOT NULL,
  `is_completed` tinyint(1) DEFAULT '0',
  `attempts` int DEFAULT '0',
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_level` (`user_id`,`level_id`),
  KEY `level_id` (`level_id`),
  CONSTRAINT `user_progress_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_progress_ibfk_2` FOREIGN KEY (`level_id`) REFERENCES `levels` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_progress`
--

LOCK TABLES `user_progress` WRITE;
/*!40000 ALTER TABLE `user_progress` DISABLE KEYS */;
INSERT INTO `user_progress` VALUES (1,2,1,1,3,'2026-11-28 07:49:35');
/*!40000 ALTER TABLE `user_progress` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_question_progress`
--

DROP TABLE IF EXISTS `user_question_progress`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_question_progress` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `level_id` int NOT NULL,
  `question_id` int NOT NULL,
  `is_completed` tinyint(1) NOT NULL DEFAULT '0',
  `attempts` int NOT NULL DEFAULT '0',
  `completed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_question` (`user_id`,`question_id`),
  KEY `idx_uqp_user_level` (`user_id`,`level_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_question_progress`
--

LOCK TABLES `user_question_progress` WRITE;
/*!40000 ALTER TABLE `user_question_progress` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_question_progress` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('student','teacher','admin') NOT NULL DEFAULT 'student',
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'siswa1','scrypt$13c9787ac3ec98dd5f23f4a77a2bfda5$d81409f82721524c6a450c29975132d8128f1f9810f8a29e1152a00986e84e9dffe9a121ebde1ed3f440896ee4fa9990fb6ca3bd162c58ecf8414995f3c70611','student'),(2,'admin','scrypt$e4788e900efd9267d370789076495e16$0786f0df6d0080173951e045579d90bdd963ff1f2fd3503a72957c796301ac509455f755a3cf45dda179f17dccc558cb1faf70049f0d84e97e16384a5f24ed20','admin'),(3,'guru1','scrypt$d0dea79e8907e5ce098a78ead1a11018$6507b04d1e29abad121fcdcf094c70906e9156ddc4384dd9ea51711188998c9b9320a868cc8f364514ef1c7d0e3337998b99f6ab2e7f3ae113b7510332089e5b','teacher');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'db_monsakun'
--

--
-- Dumping routines for database 'db_monsakun'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-29  0:14:02
