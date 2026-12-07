using System.Net;
using System.Text;
using System.Text.Json;

namespace SecureNetClient.Services;

public sealed record ApiResult(int Status, bool Ok, JsonElement Data);

/// <summary>
/// HTTP client wrapping Express REST API with persistent CookieContainer and transparent 401 refresh.
/// </summary>
public sealed class ApiBridge : IDisposable
{
    private readonly CookieContainer _cookies = new();
    private readonly HttpClientHandler _handler;
    private readonly HttpClient _http;
    private readonly SemaphoreSlim _refreshLock = new(1, 1);
    private readonly string _cookieStorePath;
    private Uri _baseUri;

    public string BaseUrl => _baseUri.ToString().TrimEnd('/');

    public ApiBridge(string baseUrl, string dataDir)
    {
        _baseUri = new Uri(baseUrl.TrimEnd('/') + "/");
        Directory.CreateDirectory(dataDir);
        _cookieStorePath = Path.Combine(dataDir, "session_cookies.json");

        _handler = new HttpClientHandler
        {
            CookieContainer = _cookies,
            UseCookies = true,
            AutomaticDecompression = DecompressionMethods.All
        };
        _http = new HttpClient(_handler)
        {
            Timeout = TimeSpan.FromSeconds(10)
        };

        LoadSavedCookies();
    }

    public void SetBaseUrl(string nextUrl)
    {
        _baseUri = new Uri(nextUrl.TrimEnd('/') + "/");
    }

    public async Task<ApiResult> RequestAsync(string method, string path, JsonElement? body = null, bool retry = false)
    {
        var cleanPath = path.StartsWith('/') ? path[1..] : path;
        var target = new Uri(_baseUri, cleanPath);

        using var req = new HttpRequestMessage(new HttpMethod(method.ToUpperInvariant()), target);
        if (body.HasValue && body.Value.ValueKind != JsonValueKind.Undefined && body.Value.ValueKind != JsonValueKind.Null)
        {
            req.Content = new StringContent(body.Value.GetRawText(), Encoding.UTF8, "application/json");
        }

        HttpResponseMessage res;
        try
        {
            res = await _http.SendAsync(req);
        }
        catch (Exception ex)
        {
            var errJson = JsonSerializer.SerializeToElement(new { message = $"Сервер API недоступен ({ex.Message})" });
            return new ApiResult(503, false, errJson);
        }

        using (res)
        {
            var status = (int)res.StatusCode;
            if (status == 401 && !retry && !cleanPath.StartsWith("auth/refresh", StringComparison.OrdinalIgnoreCase))
            {
                var refreshed = await TryRefreshAsync();
                if (refreshed)
                {
                    return await RequestAsync(method, path, body, retry: true);
                }
            }

            var raw = await res.Content.ReadAsStringAsync();
            JsonElement parsed;
            try
            {
                parsed = string.IsNullOrWhiteSpace(raw)
                    ? JsonSerializer.SerializeToElement(new { ok = res.IsSuccessStatusCode })
                    : JsonSerializer.Deserialize<JsonElement>(raw);
            }
            catch
            {
                parsed = JsonSerializer.SerializeToElement(new { message = raw });
            }

            if (cleanPath.StartsWith("auth", StringComparison.OrdinalIgnoreCase))
            {
                SaveCookies();
            }

            return new ApiResult(status, res.IsSuccessStatusCode, parsed);
        }
    }

    private async Task<bool> TryRefreshAsync()
    {
        await _refreshLock.WaitAsync();
        try
        {
            var target = new Uri(_baseUri, "auth/refresh");
            using var req = new HttpRequestMessage(HttpMethod.Post, target);
            using var res = await _http.SendAsync(req);
            if (res.IsSuccessStatusCode)
            {
                SaveCookies();
                return true;
            }
            return false;
        }
        catch
        {
            return false;
        }
        finally
        {
            _refreshLock.Release();
        }
    }

    public void ClearSession()
    {
        foreach (Cookie c in _cookies.GetCookies(_baseUri))
        {
            c.Expired = true;
        }
        if (File.Exists(_cookieStorePath))
        {
            try { File.Delete(_cookieStorePath); } catch { }
        }
    }

    private void SaveCookies()
    {
        try
        {
            var list = _cookies.GetCookies(_baseUri).Cast<Cookie>()
                .Where(c => !c.Expired)
                .Select(c => new SavedCookie(c.Name, c.Value, c.Path, c.Domain, c.HttpOnly))
                .ToList();
            File.WriteAllText(_cookieStorePath, JsonSerializer.Serialize(list));
        }
        catch
        {
            // Игнорируем ошибку записи локального кэша кук
        }
    }

    private void LoadSavedCookies()
    {
        if (!File.Exists(_cookieStorePath)) return;
        try
        {
            var json = File.ReadAllText(_cookieStorePath);
            var list = JsonSerializer.Deserialize<List<SavedCookie>>(json);
            if (list == null) return;
            foreach (var item in list)
            {
                var c = new Cookie(item.Name, item.Value, string.IsNullOrEmpty(item.Path) ? "/" : item.Path, item.Domain)
                {
                    HttpOnly = item.HttpOnly
                };
                _cookies.Add(_baseUri, c);
            }
        }
        catch
        {
            // Поврежденный кэш игнорируется
        }
    }

    public void Dispose()
    {
        _refreshLock.Dispose();
        _http.Dispose();
        _handler.Dispose();
    }

    private sealed record SavedCookie(string Name, string Value, string Path, string Domain, bool HttpOnly);
}
