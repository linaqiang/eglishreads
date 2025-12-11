addEventListener('fetch', event => {
    // 调用您的主要逻辑函数
    event.respondWith(handleRequest(event.request, event.env));
});

// 重命名您的 fetch 函数，使其在 Service Worker 模式下被调用
async function handleRequest(request, env) {
    
    // ----------------------------------------------------
    // 1. 处理非 POST 请求 (例如 GET /)
    // ----------------------------------------------------
    if (request.method !== 'POST') {
        // ... (保持不变)
        return new Response('Cloudflare Gemini Proxy Worker is running. Send POST request to activate.', {
            status: 200,
            headers: { 'Access-Control-Allow-Origin': '*' }
        });
    }

    // ----------------------------------------------------
    // 2. 动态构造目标 URL (关键修改)
    // ----------------------------------------------------
    
    const url = new URL(request.url);
    // 从请求 URL 中获取路径部分，并移除 Worker 的路由前缀 '/api/gemini'
    // 这样 path 就会变成 /v1/models/gemini-2.5-flash:generateContent
    const path = url.pathname.replace('/api/gemini', '');
    
    // 构造最终的 Gemini API URL，保留所有查询参数 (如果有的话)
    const geminiApiBaseUrl = 'https://generativelanguage.googleapis.com';
    const geminiApiUrl = geminiApiBaseUrl + path + url.search; // 使用动态路径
    
    // ----------------------------------------------------
    // 3. 处理 POST 请求 (正常的 API 代理请求)
    // ----------------------------------------------------
    try {
        // 预检请求 (OPTIONS) 处理：这是 CORS 跨域请求所必需的
        if (request.method === 'OPTIONS') {
            return new Response(null, {
                headers: {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'POST, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type',
                },
            });
        }
        
        const originalRequest = await request.json();

        const response = await fetch(geminiApiUrl, { // 使用动态 URL
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // 安全密钥 (已确认为 API_KEY)
                'x-api-key': env.API_KEY 
            },
            body: JSON.stringify(originalRequest)
        });

        // 检查 Gemini API 是否返回了错误
        if (!response.ok) {
            const errorBody = await response.text();
            return new Response(`Error from Gemini: ${errorBody}`, { status: response.status, headers: { 'Access-Control-Allow-Origin': '*' } });
        }

        // ----------------------------------------------------
        // 4. 智能响应处理：支持 JSON (聊天/Schema) 和 非 JSON (TTS 音频)
        // ----------------------------------------------------
        const contentType = response.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
            // 标准 JSON 响应 (例如：generateContent)
            const geminiResponse = await response.json();
            return new Response(JSON.stringify(geminiResponse), {
                headers: {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'POST, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type',
                }
            });

        } else {
            // 非 JSON 响应 (例如：TTS 返回的音频数据)
            // 直接返回原始的 Response 对象，并附加 CORS 头
            const newResponse = new Response(response.body, {
                status: response.status,
                statusText: response.statusText,
                headers: response.headers
            });
            // 确保 CORS 头被添加到所有响应中
            newResponse.headers.set('Access-Control-Allow-Origin', '*');
            newResponse.headers.set('Content-Type', contentType);
            
            return newResponse;
        }
    } catch (e) {
        // 捕获请求体解析错误或 Worker 内部错误
        return new Response(`Worker Error in POST handling: ${e.message}`, { status: 500, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
}