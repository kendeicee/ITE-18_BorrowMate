## Authentication

- POST `api/auth/register` → 201 Created
  - Body: id_number, full_name, email (@carsu.edu.ph), password, department?, contact_number?
  - Success:
    ```http
    POST /api/auth/register
    Content-Type: application/json

    {"id_number":"2025-00001","full_name":"Jane Doe","email":"jdoe@carsu.edu.ph","password":"Passw0rd!"}
    ```
    ```json
    {"message":"Registration successful","token":"<token>","borrower":{"borrower_id":1,"full_name":"Jane Doe","email":"jdoe@carsu.edu.ph"}}
    ```
  - Errors: 422 validation, 409/422 duplicates

- POST `api/auth/login` → 200 OK
  - Body: id_number or email, password
  - Errors: 401 invalid credentials

  Example
  ```http
  POST /api/auth/login
  Content-Type: application/json

  {"email":"jdoe@carsu.edu.ph","password":"Passw0rd!"}
  ```
  ```json
  {"message":"Login successful","token":"<token>","borrower":{"borrower_id":1,"email":"jdoe@carsu.edu.ph","full_name":"Jane Doe"}}
  ```

- GET `api/auth/me` (Bearer) → 200 OK
- POST `api/auth/logout` (Bearer) → 200 OK { message }

## Borrowers (auth)

- GET `api/borrowers` → 200 OK [Borrower]
- POST `api/borrowers` → 201 Created Borrower
  - Body: id_number, full_name, email, password, department?, contact_number?, profile_image?
  - Errors: 422 validation
- GET `api/borrowers/{borrower_id}` → 200 OK Borrower, 404 not found
- PUT `api/borrowers/{borrower_id}` → 200 OK Borrower; only self-update; 403 forbidden on others; 422 validation
- DELETE `api/borrowers/{borrower_id}` → 200 OK { message }; only self-delete; 403 forbidden on others

Example list:
```http
GET /api/borrowers
Authorization: Bearer <token>
```
```json
[{"borrower_id":1,"full_name":"Jane Doe","email":"jdoe@carsu.edu.ph"}]
```

Example create:
```http
POST /api/borrowers
Authorization: Bearer <token>
Content-Type: application/json

{"id_number":"2025-00002","full_name":"John Smith","email":"jsmith@carsu.edu.ph","password":"Passw0rd!"}
```
```json
{"borrower_id":2,"id_number":"2025-00002","full_name":"John Smith","email":"jsmith@carsu.edu.ph","department":null,"trust_score":0,"reputation_level":"New","date_registered":"...","created_at":"...","updated_at":"..."}
```

Example show:
```http
GET /api/borrowers/1
Authorization: Bearer <token>
```
```json
{"borrower_id":1,"full_name":"Jane Doe","email":"jdoe@carsu.edu.ph","department":"CCIS","trust_score":85,"reputation_level":"Trusted"}
```

Example update:
```http
PUT /api/borrowers/1
Authorization: Bearer <token>
Content-Type: application/json

{"full_name":"Jane D."}
```
```json
{"borrower_id":1,"full_name":"Jane D.","email":"jdoe@carsu.edu.ph"}
```

Example delete:
```http
DELETE /api/borrowers/1
Authorization: Bearer <token>
```
```json
{"message":"Borrower deleted successfully"}
```

## Owners (auth)

- GET `api/owners` → 200 OK [Owner]
- POST `api/owners` → 201 Created Owner
  - Body: id_number, full_name, email, password, department?, contact_number?, profile_image?
  - Errors: 422 validation
- GET `api/owners/{owner_id}` → 200 OK Owner, 404 not found
- PUT `api/owners/{owner_id}` → 200 OK Owner; only self-update; 403 forbidden on others; 422 validation
- DELETE `api/owners/{owner_id}` → 200 OK { message }; only self-delete; 403 forbidden on others

Example list:
```http
GET /api/owners
Authorization: Bearer <token>
```
```json
[{"owner_id":1,"full_name":"Alice Owner","email":"aowner@carsu.edu.ph"}]
```

Example create:
```http
POST /api/owners
Authorization: Bearer <token>
Content-Type: application/json

{"id_number":"2025-00003","full_name":"Bob Owner","email":"bowner@carsu.edu.ph","password":"Passw0rd!"}
```
```json
{"owner_id":2,"id_number":"2025-00003","full_name":"Bob Owner","email":"bowner@carsu.edu.ph","department":null,"trust_score":0,"reputation_level":"New","date_registered":"...","created_at":"...","updated_at":"..."}
```

Example show:
```http
GET /api/owners/1
Authorization: Bearer <token>
```
```json
{"owner_id":1,"full_name":"Alice Owner","email":"aowner@carsu.edu.ph","department":"CCIS","trust_score":90,"reputation_level":"Trusted"}
```

Example update:
```http
PUT /api/owners/1
Authorization: Bearer <token>
Content-Type: application/json

{"full_name":"Alice O."}
```
```json
{"owner_id":1,"full_name":"Alice O.","email":"aowner@carsu.edu.ph"}
```

Example delete:
```http
DELETE /api/owners/1
Authorization: Bearer <token>
```
```json
{"message":"Owner deleted successfully"}
```

## Categories (auth)

- GET `api/categories` → 200 OK [Category]
- POST `api/categories` → 201 Created Category
  - Body: { category_name }
  - Errors: 422 validation
- GET `api/categories/{category_id}` → 200 OK, 404
- PUT `api/categories/{category_id}` → 200 OK, 422, 404
- DELETE `api/categories/{category_id}` → 200 OK { message }, 404

Example create:
```http
POST /api/categories
Authorization: Bearer <token>
Content-Type: application/json

{"category_name":"Photography Gear"}
```
```json
{"category_id":10,"category_name":"Photography Gear","created_at":"...","updated_at":"..."}
```

Example list:
```http
GET /api/categories
Authorization: Bearer <token>
```
```json
[{"category_id":10,"category_name":"Photography Gear"}]
```

Example update/delete:
```http
PUT /api/categories/10
Authorization: Bearer <token>
Content-Type: application/json

{"category_name":"Photo Gear"}
```
```http
DELETE /api/categories/10
Authorization: Bearer <token>
```

## Items (auth, Owner/Both to create/update/delete)

- GET `api/items` → 200 OK [Item]
- POST `api/items` → 201 Created Item
  - Body: category_id, item_name, description?, image_url?, status?, rental_fee?, deposit_fee?, min_bid_price?, duration_days?
  - Errors: 401 unauthenticated, 403 role not Owner/Both, 422 validation
- GET `api/items/{item_id}` → 200 OK, 404
- PUT `api/items/{item_id}` → 200 OK (owner only), 403, 404, 422
- DELETE `api/items/{item_id}` → 200 OK { message } (owner only), 403, 404

Example create:
```http
POST /api/items
Authorization: Bearer <token>
Content-Type: application/json

{"category_id":2,"item_name":"Canon 50mm Lens","rental_fee":150.00}
```
```json
{"item_id":42,"owner_id":1,"category_id":2,"item_name":"Canon 50mm Lens","rental_fee":"150.00","created_at":"...","updated_at":"..."}
```

Example list/show:
```http
GET /api/items
Authorization: Bearer <token>
```
```json
[{"item_id":42,"item_name":"Canon 50mm Lens","status":"Available"}]
```
```http
GET /api/items/42
Authorization: Bearer <token>
```
```json
{"item_id":42,"item_name":"Canon 50mm Lens","status":"Available","owner":{"owner_id":1},"category":{"category_id":2}}
```

Example update/delete:
```http
PUT /api/items/42
Authorization: Bearer <token>
Content-Type: application/json

{"item_name":"Canon 50mm Lens (Mk II)"}
```
```http
DELETE /api/items/42
Authorization: Bearer <token>
```

## Request Items (auth, Borrower/Both to create)

- GET `api/request-items` → 200 OK [RequestItem]
- POST `api/request-items` → 201 Created RequestItem
  - Body: { item_id, start_date, end_date }
  - Errors: 403 role not Borrower/Both (if enforced), 422
- GET `api/request-items/{request_id}` → 200 OK, 404
- PUT `api/request-items/{request_id}` → 200 OK
  - Body: { request_status? (owner), borrower_rating?, owner_rating?, feedback_comment? }
  - Errors: 403 unauthorized actor, 422
- DELETE `api/request-items/{request_id}` → 200 OK { message } (borrower or item owner), 403, 404

Example create:
```http
POST /api/request-items
Authorization: Bearer <token>
Content-Type: application/json

{"item_id":42,"start_date":"2025-11-01","end_date":"2025-11-05"}
```
```json
{"request_id":5,"item_id":42,"borrower_id":1,"request_status":"Pending"}
```
Example update (owner approving):
```http
PUT /api/request-items/5
Authorization: Bearer <token>
Content-Type: application/json

{"request_status":"Approved"}
```

## Requested Unlisted Items (auth, Borrower/Both)

- GET `api/requested-unlisted-items` → 200 OK [RequestedUnlistedItem]
- POST `api/requested-unlisted-items` → 201 Created
  - Body: { item_name, description?, category?, needed_from, needed_until }
- GET `api/requested-unlisted-items/{unlisted_request_id}` → 200 OK, 404
- PUT `api/requested-unlisted-items/{unlisted_request_id}` → 200 OK, 404, 422
- DELETE `api/requested-unlisted-items/{unlisted_request_id}` → 200 OK { message }, 404

Example create:
```http
POST /api/requested-unlisted-items
Authorization: Bearer <token>
Content-Type: application/json

{"item_name":"Tripod","category":"Tools","needed_from":"2025-11-02","needed_until":"2025-11-04"}
```
```json
{"unlisted_request_id":9,"item_name":"Tripod","request_status":"Pending"}
```

## Biddings (auth)

- GET `api/biddings` → 200 OK [Bidding]
- POST `api/biddings` → 201 Created Bidding
  - Body: { item_id, bid_amount }
  - Errors: 422
- GET `api/biddings/{bid_id}` → 200 OK, 404
- PUT `api/biddings/{bid_id}` → 200 OK (bidder only), 403, 404, 422
- DELETE `api/biddings/{bid_id}` → 200 OK { message } (bidder only), 403, 404

Example create:
```http
POST /api/biddings
Authorization: Bearer <token>
Content-Type: application/json

{"item_id":42,"bid_amount":350.00}
```
```json
{"bid_id":77,"item_id":42,"bidder_id":1,"bid_amount":"350.00","created_at":"...","updated_at":"..."}
```

Example update/delete:
```http
PUT /api/biddings/77
Authorization: Bearer <token>
Content-Type: application/json

{"bid_amount":375.00}
```
```http
DELETE /api/biddings/77
Authorization: Bearer <token>
```

## Payments (auth)

- GET `api/payments` → 200 OK [Payment]
- POST `api/payments` → 201 Created Payment
  - Body: { owner_id, item_id?, request_id?, unlisted_request_id?, amount, payment_method, payment_status?, date_paid? }
  - Errors: 422
- GET `api/payments/{payment_id}` → 200 OK, 404
- PUT `api/payments/{payment_id}` → 200 OK (borrower or owner), 403, 404, 422
- DELETE `api/payments/{payment_id}` → 200 OK { message } (borrower only), 403, 404

Example create:
```http
POST /api/payments
Authorization: Bearer <token>
Content-Type: application/json

{"owner_id":2,"item_id":42,"amount":200.00,"payment_method":"Cash"}
```
```json
{"payment_id":12,"owner_id":2,"item_id":42,"amount":"200.00","payment_status":"Pending"}
```
Example update:
```http
PUT /api/payments/12
Authorization: Bearer <token>
Content-Type: application/json

{"payment_status":"Completed","date_paid":"2025-11-01T10:00:00"}
```

## Messages (auth)

- GET `api/messages` → 200 OK [Message]
  - Returns messages where current user is sender or receiver
- POST `api/messages` → 201 Created Message
  - Body: { receiver_id, content }
  - Errors: 422 validation, 422 self-message not allowed
- GET `api/messages/{message_id}` → 200 OK (participant only), 403, 404
- PUT `api/messages/{message_id}` → 200 OK
  - Body: { is_read: boolean } (only receiver can update)
  - Errors: 403, 422, 404
- DELETE `api/messages/{message_id}` → 200 OK { message } (participant only), 403, 404

Example send:
```http
POST /api/messages
Authorization: Bearer <token>
Content-Type: application/json

{"receiver_id":2,"content":"Hello!"}
```
```json
{"message_id":12,"sender_id":1,"receiver_id":2,"content":"Hello!","is_read":false,"sent_at":"...","created_at":"...","updated_at":"..."}
```

Example list/show/update/delete:
```http
GET /api/messages
Authorization: Bearer <token>
```
```json
[{"message_id":12,"content":"Hello!","is_read":false}]
```
```http
GET /api/messages/12
Authorization: Bearer <token>
```
```http
PUT /api/messages/12
Authorization: Bearer <token>
Content-Type: application/json

{"is_read":true}
```
```http
DELETE /api/messages/12
Authorization: Bearer <token>
```

---

General notes
- All endpoints return JSON.
- Authenticated routes require `Authorization: Bearer <token>` (Laravel Sanctum).
- Validation failures return 422 with error details.
- Not found returns 404; unauthorized returns 401; forbidden actions return 403.
