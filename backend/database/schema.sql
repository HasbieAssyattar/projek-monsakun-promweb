CREATE DATABASE IF NOT EXISTS monsakun_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE monsakun_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('student', 'teacher') DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS levels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  level_number INT NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL,
  instruction TEXT NOT NULL,
  target_equation VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  level_id INT NOT NULL,
  sentence_text VARCHAR(255) NOT NULL,
  card_role ENUM('INITIAL', 'CHANGE', 'QUESTION', 'DUMMY') NOT NULL,
  object_name VARCHAR(60) NOT NULL,
  quantity INT NULL,
  operation ENUM('ADD', 'SUBTRACT', 'NONE') DEFAULT 'NONE',
  FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  level_id INT NOT NULL,
  is_completed BOOLEAN DEFAULT FALSE,
  attempts INT DEFAULT 0,
  completed_at TIMESTAMP NULL,
  UNIQUE KEY uniq_user_level (user_id, level_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS interaction_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  level_id INT NOT NULL,
  selected_card_ids JSON NOT NULL,
  is_correct BOOLEAN NOT NULL,
  feedback TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
);
