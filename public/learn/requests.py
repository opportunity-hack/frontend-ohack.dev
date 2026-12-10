"""A small stand-in for the `requests` library, for Python running in the browser.

Real `requests` needs network sockets, which a browser does not give to Python.
This module offers the part of the same interface the lessons use and sends the
call with the browser's own HTTP machinery, so `requests.post(url, json=...)`
makes a real request over the internet.

Supported: get / post / put / patch / delete / request, with params=, data=,
json=, headers=, timeout=. A Response has status_code, ok, text, headers, url,
json() and raise_for_status().
"""

import json as _json
from urllib.parse import urlencode as _urlencode

import _learn_host


class RequestException(Exception):
    def __init__(self, *args, response=None):
        super().__init__(*args)
        self.response = response


class HTTPError(RequestException):
    pass


class ConnectionError(RequestException):  # noqa: A001 - same name as real requests
    pass


class Timeout(RequestException):
    pass


class Response:
    def __init__(self, status_code, text, headers, url):
        self.status_code = status_code
        self.text = text
        self.headers = headers
        self.url = url

    @property
    def ok(self):
        return self.status_code < 400

    def json(self):
        return _json.loads(self.text)

    def raise_for_status(self):
        if self.status_code >= 400:
            raise HTTPError(f"{self.status_code} Error for url: {self.url}", response=self)

    def __repr__(self):
        return f"<Response [{self.status_code}]>"


def _seconds(timeout):
    if timeout is None:
        return 30.0
    if isinstance(timeout, (tuple, list)):
        return float(max(t for t in timeout if t is not None))
    return float(timeout)


def request(method, url, *, params=None, data=None, json=None, headers=None, timeout=None):
    send_headers = {str(k): str(v) for k, v in (headers or {}).items()}
    body = None
    if json is not None:
        body = _json.dumps(json)
        send_headers.setdefault("Content-Type", "application/json")
    elif data is not None:
        if isinstance(data, (dict, list, tuple)):
            body = _urlencode(data)
            send_headers.setdefault("Content-Type", "application/x-www-form-urlencoded")
        else:
            body = str(data)
    if params:
        url = url + ("&" if "?" in url else "?") + _urlencode(params)

    raw = _learn_host.http(
        str(method).upper(), str(url), _json.dumps(send_headers), body, _seconds(timeout)
    )
    result = _json.loads(str(raw))
    if result.get("error") == "timeout":
        raise Timeout(f"The request to {url} timed out.")
    if result.get("error"):
        raise ConnectionError(f"Could not reach {url}.")
    return Response(
        int(result.get("status", 0)), result.get("text", ""), result.get("headers", {}), url
    )


def get(url, **kwargs):
    return request("GET", url, **kwargs)


def post(url, **kwargs):
    return request("POST", url, **kwargs)


def put(url, **kwargs):
    return request("PUT", url, **kwargs)


def patch(url, **kwargs):
    return request("PATCH", url, **kwargs)


def delete(url, **kwargs):
    return request("DELETE", url, **kwargs)
