<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

class BusinessException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $errorCode,
        public readonly int $statusCode = 400
    ) {
        parent::__construct($message);
    }
}
