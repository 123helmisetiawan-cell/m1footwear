<?php

namespace App\Models;

class JobExecutionLog extends M1Model
{
    use HasLegacyCuid;

    protected $table = 'job_execution_log';

    public $timestamps = false;

    protected $casts = [
        'startedAt' => 'datetime',
        'finishedAt' => 'datetime',
        'processedCount' => 'integer',
        'meta' => 'array',
    ];
}
