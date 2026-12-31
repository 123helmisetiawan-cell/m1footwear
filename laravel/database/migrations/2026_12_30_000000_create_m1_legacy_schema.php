<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use RuntimeException;

return new class extends Migration
{
    public function up(): void
    {
        $connection = DB::connection();

        if (! in_array($connection->getDriverName(), ['mysql', 'mariadb'], true)) {
            throw new RuntimeException('Skema M1 hanya mendukung MySQL/MariaDB.');
        }

        $schemaPath = database_path('schema/legacy-mysql.sql');
        $sql = file_get_contents($schemaPath);

        if ($sql === false) {
            throw new RuntimeException('File skema MySQL M1 tidak dapat dibaca.');
        }

        preg_match_all('/^CREATE TABLE `([^`]+)`/m', $sql, $matches);
        $tableNames = $matches[1] ?? [];

        if (count($tableNames) !== 44) {
            throw new RuntimeException('Baseline M1 harus berisi tepat 44 tabel.');
        }

        $schema = $connection->getSchemaBuilder();
        $existingTables = array_values(array_filter(
            $tableNames,
            static fn (string $table): bool => $schema->hasTable($table),
        ));

        if ($existingTables !== []) {
            throw new RuntimeException(
                'Baseline M1 hanya untuk database kosong; tabel berikut sudah ada: '.
                implode(', ', $existingTables),
            );
        }

        $statements = preg_split('/;\s*(?=--|$)/', $sql);

        if ($statements === false) {
            throw new RuntimeException('Pemisahan statement baseline MySQL M1 gagal.');
        }

        $statements = array_values(array_filter(
            $statements,
            static fn (string $statement): bool => trim($statement) !== '',
        ));

        if (count($statements) !== 102) {
            throw new RuntimeException('Baseline MySQL M1 harus berisi 102 statement.');
        }

        foreach ($statements as $statement) {
            $connection->unprepared($statement);
        }
    }

    public function down(): void
    {
        throw new RuntimeException(
            'Rollback skema M1 dinonaktifkan untuk mencegah penghapusan data.',
        );
    }
};
