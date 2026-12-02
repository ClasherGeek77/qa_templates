# HTTP status codes: a tester's cheat sheet

what each code means, what usually causes it, and what to check. the meanings follow RFC 9110. only the rows marked "try it" were run against the local reqres clone (https://github.com/ClasherGeek77/reqresin_clone) while writing this page.

## the five classes

| class | meaning | who is at fault |
|---|---|---|
| 1xx | informational, the request is still going | nobody |
| 2xx | success | nobody |
| 3xx | go somewhere else | nobody, unless it loops |
| 4xx | the client sent something the server will not accept | the caller (your test, the app, the user) |
| 5xx | the server failed on a request that looked valid | the service |

a test that expects an error should check three things: the status code, the error body (message and field, if the service has a format for it) and that nothing was changed on the server.

## success and redirect codes tests meet most

| code | name | what it means | what to check |
|---|---|---|---|
| 200 | OK | done, the answer is in the body | the body, not only the code |
| 201 | Created | a new thing was made | the body has the new id; a `Location` header often points to it; a GET afterwards finds it |
| 202 | Accepted | taken, but not finished yet (async) | poll the status link until it is done; do not assert the final result at once |
| 204 | No Content | done, and there is deliberately no body | the body is empty; a DELETE usually answers this |
| 301 / 308 | Moved Permanently / Permanent Redirect | the address changed for good | the `Location` header; 308 keeps the method and body, 301 may turn a POST into a GET |
| 302 / 307 | Found / Temporary Redirect | the address changed for now | the `Location` header; 307 keeps the method and body, 302 may turn a POST into a GET |
| 304 | Not Modified | your cached copy is still good | the request had `If-None-Match` or `If-Modified-Since`; there is no body |

## client errors (4xx)

| code | name | usual cause | what a tester checks |
|---|---|---|---|
| 400 | Bad Request | malformed or missing input: broken JSON, a missing required field, a wrong type | the message names the field; nothing was created |
| 401 | Unauthorized | no credentials, expired token, wrong password (it means "not authenticated", the name is historical) | a `WWW-Authenticate` header; the same call succeeds with a valid token |
| 403 | Forbidden | logged in, but not allowed to do this | a different role gets 200; the error does not leak whether the thing exists |
| 404 | Not Found | no such path or no such record | the id is well-formed but absent; a wrong path is also 404 |
| 405 | Method Not Allowed | right path, wrong verb (DELETE on a read-only list) | an `Allow` header lists the verbs that work |
| 406 | Not Acceptable | the `Accept` header asks for a format the server cannot give | change `Accept` and it works |
| 408 | Request Timeout | the client was too slow sending the request | a slow upload or an idle connection |
| 409 | Conflict | the request clashes with the current state: a duplicate email, an edit on an old version | repeat the call and it fails the same way; the state did not change |
| 410 | Gone | it existed and was removed on purpose | unlike 404, it will not come back |
| 413 | Content Too Large | the body is over the server's limit | the limit value; a smaller body passes |
| 415 | Unsupported Media Type | wrong `Content-Type`, for example form data sent to a JSON-only route | set `Content-Type: application/json` and it works |
| 422 | Unprocessable Content | the JSON is valid but breaks a business rule (an email without `@`, an end date before the start) | field-level messages; a 400 vs 422 split is a team choice, check the API's own docs |
| 429 | Too Many Requests | rate limit | a `Retry-After` header; the call works after the wait |

## server errors (5xx)

| code | name | usual cause | what a tester checks |
|---|---|---|---|
| 500 | Internal Server Error | an unhandled bug or exception | this is a finding: bad input should give a 4xx, never a 500; no stack trace in the body |
| 501 | Not Implemented | the server does not know the method at all | rare; compare with 405 |
| 502 | Bad Gateway | a proxy or gateway got a broken answer from the service behind it | the service behind it is down or crashing |
| 503 | Service Unavailable | overloaded or in maintenance | a `Retry-After` header; it recovers by itself |
| 504 | Gateway Timeout | a proxy waited too long for the service behind it | a slow query or a stuck dependency |

## pairs that get mixed up

| pair | the difference |
|---|---|
| 401 vs 403 | 401: the server does not know who you are. 403: it knows, and you are not allowed |
| 400 vs 422 | 400: the request could not be read (syntax). 422: it was read and the content is wrong (rules) |
| 404 vs 410 | 404: not found, maybe never existed. 410: it existed and was removed on purpose |
| 404 vs 403 | some services answer 404 instead of 403 on purpose, so a stranger cannot learn that a record exists |
| 500 vs 502 / 503 / 504 | 500: the service itself broke. 502, 503, 504: something in front of it or behind it did |
| 301 vs 308, 302 vs 307 | the old pair may change a POST into a GET when it redirects, the new pair never does |

## retries

- safe to retry on their own: GET, HEAD, PUT and DELETE (they repeat to the same result), after 502, 503, 504, 408 and 429, and wait for `Retry-After` when it is given.
- not safe without care: POST. A retry after a timeout can create a second record. Look for an idempotency key.
- never retry 400, 401, 403, 404, 409, 422 unchanged: the same request gets the same answer.

## try it on the reqres clone

start the clone (`python3 server.py` in `reqresin_clone`, port 40000), then:

| code | command | what you see |
|---|---|---|
| 200 | `curl -i localhost:40000/api/users/1` | the user as JSON |
| 201 | `curl -i -X POST -H 'Content-Type: application/json' -d '{"name":"a","job":"b"}' localhost:40000/api/users` | the name and job echoed, with an id and `createdAt` |
| 204 | `curl -i -X DELETE localhost:40000/api/users/1` | no body |
| 404 | `curl -i localhost:40000/api/users/23` | an empty JSON object; any path under `/api` that does not exist also gives 404 |
| 400 | `curl -i -X POST -H 'Content-Type: application/json' -d '{"email":"a@b.c"}' localhost:40000/api/login` | `{"error": "Missing password"}`; a body that is not JSON also gives 400 |

the clone never answers 401, 403, 405, 429 or any 5xx (a `PUT` to `/api/login` gives 404, not 405). to see any code you ask for, use `curl -i https://httpbin.org/status/503`: that service answers with the code in the path (checked with 418 and 503). it is a public service, so do not send anything private to it.
