// Service gọi AI Service (Python FastAPI)
// Tất cả giao tiếp với AI Service đi qua module này
const https = require('https');
const http = require('http');
const { URL } = require('url');

/**
 * Gọi HTTP tới AI Service
 * @param {string} path - đường dẫn API, ví dụ '/extract'
 * @param {object} body - request body (JSON)
 * @returns {Promise<object>} - response body đã parse JSON
 */
function callAI(path, body) {
  return new Promise((resolve, reject) => {
    const baseUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    const url = new URL(path, baseUrl);
    const payload = JSON.stringify(body);

    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        ...(process.env.AI_SERVICE_API_KEY && { 'X-API-Key': process.env.AI_SERVICE_API_KEY }),
      },
    };

    const transport = url.protocol === 'https:' ? https : http;

    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            const err = new Error(parsed.detail || parsed.message || 'AI Service error');
            err.statusCode = res.statusCode;
            reject(err);
          }
        } catch {
          reject(new Error('AI Service trả về response không hợp lệ'));
        }
      });
    });

    req.on('error', (err) => {
      err.message = `Không thể kết nối AI Service: ${err.message}`;
      err.statusCode = 503;
      reject(err);
    });

    req.setTimeout(30000, () => {
      req.destroy();
      const err = new Error('AI Service timeout (30s)');
      err.statusCode = 504;
      reject(err);
    });

    req.write(payload);
    req.end();
  });
}

/**
 * Gọi DELETE tới AI Service
 * @param {string} path - đường dẫn API, ví dụ '/session/123'
 */
function callAIDelete(path) {
  return new Promise((resolve, reject) => {
    const baseUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    const url = new URL(path, baseUrl);

    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname,
      method: 'DELETE',
      headers: {
        ...(process.env.AI_SERVICE_API_KEY && { 'X-API-Key': process.env.AI_SERVICE_API_KEY }),
      },
    };

    const transport = url.protocol === 'https:' ? https : http;

    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed);
        } catch {
          resolve({ success: true });
        }
      });
    });

    req.on('error', (err) => {
      err.message = `Không thể kết nối AI Service: ${err.message}`;
      err.statusCode = 503;
      reject(err);
    });

    req.end();
  });
}

/**
 * POST /extract
 * Gửi ảnh base64 → AI trích xuất face embedding
 * @param {string} imageBase64 - ảnh dạng base64 (có hoặc không có data URI prefix)
 * @returns {{ embedding: number[], is_real: boolean, confidence: number }}
 */
async function extractFace(imageBase64) {
  return callAI('/extract', {
    image: imageBase64,
    check_liveness: true,
  });
}

/**
 * POST /session/load
 * Load danh sách sinh viên + embeddings vào cache của AI Service khi mở buổi học.
 * Mỗi SV có nhiều embedding (đăng ký đa góc) → trường `embeddings` là mảng-các-mảng.
 * @param {number} sessionId
 * @param {Array<{ student_id: string, full_name: string, embeddings: number[][] }>} students
 */
async function loadSession(sessionId, students) {
  return callAI('/session/load', {
    session_id: sessionId,
    students,
  });
}

/**
 * POST /recognize
 * Nhận diện khuôn mặt trong 1 buổi học
 * @param {string} imageBase64
 * @param {number} sessionId
 * @returns {{ student_id: string, similarity: number, full_name: string, is_real: boolean }}
 */
async function recognize(imageBase64, sessionId) {
  return callAI('/recognize', {
    image: imageBase64,
    session_id: sessionId,
    check_liveness: true,
  });
}

/**
 * DELETE /session/:sessionId
 * Xóa cache khi đóng buổi học
 * @param {number} sessionId
 */
async function unloadSession(sessionId) {
  return callAIDelete(`/session/${sessionId}`);
}

module.exports = { extractFace, loadSession, recognize, unloadSession };
