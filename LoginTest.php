<?php
    const BASE_URL   = 'https://customercare.avianbrands.com/avian-utility/';
    const API_KEY    = 'aViAN-4p1!@123xaP1-Av14n';
    const CIPHER_KEY = 'OusUBSKccm9EJo/2+sShtlpeR8Amb4DzZ26RAXe+BPY=';

    function encryptPassword(string $password): string
    {
    $key = base64_decode(CIPHER_KEY, true);
    if ($key === false || strlen($key) !== 32) {
        throw new RuntimeException('CIPHER_KEY harus base64 dari 32 byte.');
    }
    $iv      = random_bytes(12);
    $payload = json_encode(['p' => $password, 't' => time(), 'n' => bin2hex(random_bytes(16))]);
    $cipher  = openssl_encrypt($payload, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
    return base64_encode($iv . $tag . $cipher);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json');
    $in = json_decode(file_get_contents('php://input'), true) ?: [];

    try {
        $body = json_encode([
            'username' => (string) ($in['username'] ?? ''),
            'password' => encryptPassword((string) ($in['password'] ?? '')),
        ]);
    } catch (Throwable $e) {
        echo json_encode(['ok' => false, 'error' => $e->getMessage()]);
        exit;
    }

    $url = rtrim(BASE_URL, '/') . '/api/v1/check-login';
    $ch  = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS      => 5,
        CURLOPT_POSTREDIR      => CURL_REDIR_POST_ALL,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Accept: application/json',
            'x-api-key: ' . API_KEY,
        ],
    ]);
    $raw  = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $cerr = curl_error($ch);
    curl_close($ch);

    $json = is_string($raw) ? json_decode($raw, true) : null;
    echo json_encode([
        'ok'     => $cerr === '' && is_array($json) && array_key_exists('status', $json),
        'status' => is_array($json) ? ($json['status'] ?? null) : null,
        'http'   => $http,
        'url'    => $url,
        'error'  => $cerr ?: null,
        'raw'    => $raw,
    ]);
    exit;
    }
?>
<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Test Check Login</title>
    <style>
        body {
            font-family: system-ui, sans-serif;
            background: #f3f4f6;
            margin: 0;
            display: grid;
            place-items: center;
            min-height: 100vh;
            padding: 16px
        }

        .card {
            background: #fff;
            padding: 24px;
            border-radius: 12px;
            box-shadow: 0 2px 12px #0001;
            width: 100%;
            max-width: 380px
        }

        h1 {
            font-size: 18px;
            margin: 0 0 16px
        }

        label {
            display: block;
            font-size: 13px;
            margin: 12px 0 4px
        }

        input {
            width: 100%;
            box-sizing: border-box;
            padding: 10px;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            font-size: 15px
        }

        button {
            margin-top: 16px;
            width: 100%;
            padding: 11px;
            border: 0;
            border-radius: 8px;
            background: #2563eb;
            color: #fff;
            font-size: 15px;
            cursor: pointer
        }

        button:disabled {
            opacity: .6
        }

        #result {
            margin-top: 16px;
            padding: 12px;
            border-radius: 8px;
            font-weight: 600;
            display: none
        }

        .true {
            background: #dcfce7;
            color: #166534
        }

        .false {
            background: #fee2e2;
            color: #991b1b
        }

        .err {
            background: #fef9c3;
            color: #854d0e
        }

        pre {
            font-weight: 400;
            font-size: 12px;
            white-space: pre-wrap;
            word-break: break-all;
            margin: 8px 0 0
        }
    </style>
</head>

<body>
    <form class="card" id="f">
        <h1>Test Check Login</h1>
        <label for="u">Username</label>
        <input id="u" autocomplete="username" required>
        <label for="p">Password</label>
        <input id="p" type="password" autocomplete="current-password" required>
        <button id="b">Cek Login</button>
        <div id="result"></div>
    </form>
    <script>
        const f = document.getElementById('f'), r = document.getElementById('result'), b = document.getElementById('b');
        f.addEventListener('submit', async e => {
            e.preventDefault();
            b.disabled = true; r.style.display = 'none';
            try {
                const res = await fetch(location.href, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: u.value, password: p.value })
                });
                const d = await res.json();
                let cls, text;
                if (d.ok) { cls = d.status ? 'true' : 'false'; text = 'status: ' + (d.status ? 'TRUE (login berhasil)' : 'FALSE (login gagal)'); }
                else { cls = 'err'; text = 'ERROR' + (d.error ? ': ' + d.error : ''); }
                r.className = cls; r.style.display = 'block';
                r.innerHTML = '';
                r.append(text);
                const pre = document.createElement('pre');
                pre.textContent = d.url ? `HTTP ${d.http}\n${d.url}\n${d.raw ?? ''}` : '';
                r.append(pre);
            } catch (err) {
                r.className = 'err'; r.style.display = 'block'; r.textContent = 'ERROR: ' + err.message;
            }
            b.disabled = false;
        });
    </script>
</body>

</html>