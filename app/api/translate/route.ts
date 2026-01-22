import OpenAI from 'openai';

// Type definitions
interface TranslateRequest {
  text: string;
}

interface TranslateResponse {
  translatedText: string;
  processingTime: number;
  characterCount: number;
  model: string;
}

interface ErrorResponse {
  error: string;
  details?: string;
  retryAfter?: number;
}

// In-memory rate limiter
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function getClientIP(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }
  return 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  const maxRequests = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '10', 10);
  const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10);
  const now = Date.now();

  const record = rateLimitMap.get(ip);

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return { allowed: true };
  }

  if (record.count >= maxRequests) {
    const retryAfter = Math.ceil((record.resetTime - now) / 1000);
    return { allowed: false, retryAfter };
  }

  record.count++;
  return { allowed: true };
}

export async function POST(request: Request): Promise<Response> {
  // Validate API key configuration
  if (!process.env.OPENAI_API_KEY) {
    const errorResponse: ErrorResponse = {
      error: 'OpenAI API key not configured',
    };
    return Response.json(errorResponse, { status: 500 });
  }

  // Check rate limit
  const clientIP = getClientIP(request);
  const rateLimitResult = checkRateLimit(clientIP);

  if (!rateLimitResult.allowed) {
    const errorResponse: ErrorResponse = {
      error: 'Too many requests',
      details: 'Rate limit exceeded. Please try again later.',
      retryAfter: rateLimitResult.retryAfter,
    };
    return Response.json(errorResponse, {
      status: 429,
      headers: {
        'Retry-After': String(rateLimitResult.retryAfter),
      },
    });
  }

  // Parse and validate request body
  let body: TranslateRequest;
  try {
    body = await request.json();
  } catch {
    const errorResponse: ErrorResponse = {
      error: 'Invalid JSON body',
      details: 'Request body must be valid JSON.',
    };
    return Response.json(errorResponse, { status: 400 });
  }

  const { text } = body;

  // Validate text field
  if (!text || typeof text !== 'string') {
    const errorResponse: ErrorResponse = {
      error: 'Missing or invalid text field',
      details: 'Request must include a "text" field with a string value.',
    };
    return Response.json(errorResponse, { status: 400 });
  }

  if (text.length < 10) {
    const errorResponse: ErrorResponse = {
      error: 'Text too short',
      details: 'Text must be at least 10 characters long.',
    };
    return Response.json(errorResponse, { status: 400 });
  }

  if (text.length > 5000) {
    const errorResponse: ErrorResponse = {
      error: 'Text too long',
      details: 'Text must not exceed 5000 characters.',
    };
    return Response.json(errorResponse, { status: 400 });
  }

  // Initialize OpenAI client
  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const startTime = Date.now();

  try {
    const response = await openai.chat.completions.create({
      model,
      temperature: 0.7,
      messages: [
        {
          role: 'system',
          content:
            'You are a plain language translator. Your job is to take confusing, jargon-filled, or overly complex text and translate it into clear, simple language that anyone can understand. Remove unnecessary jargon, explain complex terms in simple words, and be direct and honest about what the text is actually saying.',
        },
        {
          role: 'user',
          content: `Translate the following text into clear, simple language that anyone can understand. Remove jargon, explain complex terms, and be direct:\n\n${text}`,
        },
      ],
    });

    const processingTime = Date.now() - startTime;
    const translatedText = response.choices[0]?.message?.content || '';

    const successResponse: TranslateResponse = {
      translatedText,
      processingTime,
      characterCount: text.length,
      model,
    };

    return Response.json(successResponse, { status: 200 });
  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error(`[${new Date().toISOString()}] OpenAI API error after ${processingTime}ms:`, error);

    // Handle specific OpenAI error types
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401) {
        const errorResponse: ErrorResponse = {
          error: 'Authentication error',
          details: 'Invalid API key. Please check your OpenAI API key configuration.',
        };
        return Response.json(errorResponse, { status: 500 });
      }

      if (error.status === 429) {
        const errorResponse: ErrorResponse = {
          error: 'OpenAI rate limit exceeded',
          details: 'The OpenAI API rate limit has been reached. Please try again later.',
          retryAfter: 60,
        };
        return Response.json(errorResponse, {
          status: 429,
          headers: { 'Retry-After': '60' },
        });
      }

      if (error.status === 503 || error.status === 500) {
        const errorResponse: ErrorResponse = {
          error: 'OpenAI service unavailable',
          details: 'The OpenAI service is temporarily unavailable. Please try again later.',
        };
        return Response.json(errorResponse, { status: 503 });
      }
    }

    // Generic error fallback
    const errorResponse: ErrorResponse = {
      error: 'Translation failed',
      details: 'An unexpected error occurred while processing your request.',
    };
    return Response.json(errorResponse, { status: 500 });
  }
}
