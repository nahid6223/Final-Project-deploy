-- ============================================================================
-- REEL production reseed — STEP 1: FULL BACKUP (run this FIRST, on the prod box)
-- ----------------------------------------------------------------------------
-- Takes a full backup of the live database to /opt/reel, then verifies the file
-- is restorable. DO NOT run 02_cleanup.sql until this completes AND the final
-- "BACKUP VERIFIED OK" message prints.
--
-- Prerequisites / gotchas:
--   * DB NAME: assumed [MovieDB] (from the app's connection string). If prod uses
--     a different DB name, change every [MovieDB] below.
--   * /opt/reel must exist and be WRITABLE BY THE SQL SERVER SERVICE ACCOUNT
--     (on Linux that's the `mssql` user, not your shell user):
--         sudo mkdir -p /opt/reel && sudo chown mssql:mssql /opt/reel
--   * WITH COMPRESSION requires Standard/Enterprise/Developer edition. If prod is
--     SQL Server EXPRESS, delete the `, COMPRESSION` token or the backup will fail.
-- ============================================================================
SET NOCOUNT ON;

DECLARE @db  SYSNAME       = N'MovieDB';
DECLARE @ts  NVARCHAR(20)  = CONVERT(NVARCHAR(8), GETDATE(), 112) + N'_'
                           + REPLACE(CONVERT(NVARCHAR(8), GETDATE(), 108), ':', N'');
DECLARE @path NVARCHAR(400)= N'/opt/reel/' + @db + N'_prewipe_' + @ts + N'.bak';

DECLARE @sql NVARCHAR(MAX) = N'
BACKUP DATABASE [' + @db + N']
TO DISK = N''' + @path + N'''
WITH FORMAT, INIT, COMPRESSION, CHECKSUM, STATS = 5,
     NAME = N''' + @db + N' full pre-reseed backup'';';

PRINT N'Backing up [' + @db + N'] to: ' + @path;
EXEC (@sql);

-- Verify the backup is complete and restorable before anyone deletes anything.
DECLARE @verify NVARCHAR(MAX) = N'RESTORE VERIFYONLY FROM DISK = N''' + @path + N''' WITH CHECKSUM;';
EXEC (@verify);

PRINT N'==================================================';
PRINT N'BACKUP VERIFIED OK  ->  ' + @path;
PRINT N'Safe to proceed to 02_cleanup.sql';
PRINT N'==================================================';
