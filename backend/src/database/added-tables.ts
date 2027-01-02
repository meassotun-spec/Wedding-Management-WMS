/** Tables added after the first release. Keep in step with database/schema.sql. */
export const ADDED_TABLES = [
  `CREATE TABLE IF NOT EXISTS role_permissions (
    role ENUM('couple', 'agency', 'vendor', 'guest') NOT NULL,
    module VARCHAR(40) NOT NULL,
    level ENUM('none', 'view', 'manage') NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (role, module)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    user_id INT UNSIGNED PRIMARY KEY,
    token_hash CHAR(64) NULL UNIQUE,
    expires_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,
];
