# BorrowMate Database Schema

This document outlines the database schema for the BorrowMate application, including tables, attributes, data types, and relationships. The schema reflects the post-migration state after refactoring the user system into separate `borrowers` and `owners` tables.

## Tables Overview

### 1. borrowers
**Description**: Stores information about users who borrow items. Renamed from `users` table with role_type added.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| borrower_id        | unsignedInteger (auto-increment) | No | - | Primary key |
| id_number          | string(20)        | No | - | Unique identifier |
| full_name          | string(100)       | No | - | User's full name |
| email              | string(100)       | No | - | Unique email address |
| password_hash      | string(255)       | Yes | - | Hashed password |
| department         | string(50)        | Yes | - | User's department |
| role_type          | enum('Borrower', 'Owner', 'Both') | No | 'Borrower' | User's role |
| contact_number     | string(15)        | Yes | - | Contact phone number |
| profile_image      | string(255)       | Yes | - | Profile image URL/path |
| trust_score        | integer           | No | 100 | Trust score (0-100) |
| date_registered    | dateTime          | No | now() | Registration date |
| reputation_level   | enum('Bronze', 'Silver', 'Gold', 'Platinum') | No | 'Bronze' | Reputation level |
| remember_token     | string(100)       | Yes | - | Laravel remember token |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- One-to-many with `request_item` (borrower_id)
- One-to-many with `biddings` (bidder_id)
- One-to-many with `payments` (borrower_id)
- One-to-many with `messages` (sender_id, receiver_id)
- One-to-many with `requested_unlisted_items` (requester_id)

### 2. owners
**Description**: Stores information about users who own/lend items.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| owner_id           | unsignedInteger (auto-increment) | No | - | Primary key |
| id_number          | string(20)        | No | - | Unique identifier |
| full_name          | string(100)       | No | - | Owner's full name |
| email              | string(100)       | No | - | Unique email address |
| password_hash      | string(255)       | Yes | - | Hashed password |
| department         | string(50)        | Yes | - | Owner's department |
| contact_number     | string(15)        | Yes | - | Contact phone number |
| profile_image      | string(255)       | Yes | - | Profile image URL/path |
| trust_score        | integer           | No | 100 | Trust score (0-100) |
| date_registered    | dateTime          | No | now() | Registration date |
| reputation_level   | enum('Bronze', 'Silver', 'Gold', 'Platinum') | No | 'Bronze' | Reputation level |
| role_type          | enum('Borrower', 'Owner', 'Both') | No | 'Owner' | Owner's role |
| remember_token     | string(100)       | Yes | - | Laravel remember token |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- One-to-many with `items` (owner_id)
- One-to-many with `payments` (owner_id)

### 3. categories
**Description**: Stores item categories.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| category_id        | unsignedInteger (auto-increment) | No | - | Primary key |
| category_name      | string(100)       | No | - | Category name |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- One-to-many with `items` (category_id)

### 4. items
**Description**: Stores information about borrowable items.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| item_id            | unsignedInteger (auto-increment) | No | - | Primary key |
| owner_id           | unsignedInteger   | No | - | Foreign key to owners |
| category_id        | unsignedInteger   | No | - | Foreign key to categories |
| item_name          | string(100)       | No | - | Item name |
| description        | text              | Yes | - | Item description |
| image_url          | string(255)       | Yes | - | Item image URL |
| status             | enum('Available', 'Borrowed', 'Under Bidding', 'Unavailable') | No | 'Available' | Item availability status |
| rental_fee         | decimal(10,2)     | Yes | - | Rental fee |
| deposit_fee        | decimal(10,2)     | Yes | - | Deposit fee |
| min_bid_price      | decimal(10,2)     | Yes | - | Minimum bid price |
| duration_days      | integer           | Yes | - | Rental duration in days |
| date_posted        | dateTime          | No | now() | Date item was posted |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Many-to-one with `owners` (owner_id)
- Many-to-one with `categories` (category_id)
- One-to-many with `request_item` (item_id)
- One-to-many with `biddings` (item_id)
- One-to-many with `payments` (item_id)

### 5. request_item
**Description**: Stores item borrowing requests.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| request_id         | unsignedInteger (auto-increment) | No | - | Primary key |
| borrower_id        | unsignedInteger   | No | - | Foreign key to borrowers |
| item_id            | unsignedInteger   | No | - | Foreign key to items |
| start_date         | date              | Yes | - | Requested start date |
| end_date           | date              | Yes | - | Requested end date |
| request_status     | enum('Pending', 'Approved', 'Rejected', 'Returned') | No | 'Pending' | Request status |
| date_requested     | dateTime          | No | now() | Date request was made |
| borrower_rating    | integer           | Yes | - | Rating given by borrower |
| owner_rating       | integer           | Yes | - | Rating given by owner |
| feedback_comment   | text              | Yes | - | Feedback comment |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Many-to-one with `borrowers` (borrower_id)
- Many-to-one with `items` (item_id)
- One-to-many with `payments` (request_id)

### 6. requested_unlisted_items
**Description**: Stores requests for items not yet listed.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| unlisted_request_id| unsignedInteger (auto-increment) | No | - | Primary key |
| requester_id       | unsignedInteger   | No | - | Foreign key to borrowers |
| item_name          | string(100)       | Yes | - | Requested item name |
| description        | text              | Yes | - | Item description |
| category           | string(100)       | Yes | - | Requested category |
| needed_from        | date              | Yes | - | Needed from date |
| needed_until       | date              | Yes | - | Needed until date |
| request_status     | enum('Pending', 'Listed', 'Rejected') | No | 'Pending' | Request status |
| date_requested     | dateTime          | No | now() | Date request was made |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Many-to-one with `borrowers` (requester_id)
- One-to-many with `payments` (unlisted_request_id)

### 7. biddings
**Description**: Stores bidding information for items.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| bid_id             | unsignedInteger (auto-increment) | No | - | Primary key |
| item_id            | unsignedInteger   | No | - | Foreign key to items |
| bidder_id          | unsignedInteger   | No | - | Foreign key to borrowers |
| bid_amount         | decimal(10,2)     | No | - | Bid amount |
| bid_date           | dateTime          | No | now() | Date of bid |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Many-to-one with `items` (item_id)
- Many-to-one with `borrowers` (bidder_id)

### 8. payments
**Description**: Stores payment information.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| payment_id         | unsignedInteger (auto-increment) | No | - | Primary key |
| borrower_id        | unsignedInteger   | No | - | Foreign key to borrowers |
| owner_id           | unsignedInteger   | No | - | Foreign key to owners |
| item_id            | unsignedInteger   | Yes | - | Foreign key to items |
| request_id         | unsignedInteger   | Yes | - | Foreign key to request_item |
| unlisted_request_id| unsignedInteger   | Yes | - | Foreign key to requested_unlisted_items |
| amount             | decimal(10,2)     | No | - | Payment amount |
| payment_method     | enum('Cash', 'GCash', 'Online') | No | - | Payment method |
| payment_status     | enum('Pending', 'Completed', 'Refunded') | No | 'Pending' | Payment status |
| date_paid          | dateTime          | Yes | - | Date payment was made |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Many-to-one with `borrowers` (borrower_id)
- Many-to-one with `owners` (owner_id)
- Many-to-one with `items` (item_id)
- Many-to-one with `request_item` (request_id)
- Many-to-one with `requested_unlisted_items` (unlisted_request_id)

### 9. messages
**Description**: Stores user messages.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| message_id         | unsignedInteger (auto-increment) | No | - | Primary key |
| sender_id          | unsignedInteger   | No | - | Foreign key to borrowers |
| receiver_id        | unsignedInteger   | No | - | Foreign key to borrowers |
| content            | text              | No | - | Message content |
| sent_at            | dateTime          | No | now() | Date/time message sent |
| is_read            | boolean           | No | false | Read status |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Many-to-one with `borrowers` (sender_id)
- Many-to-one with `borrowers` (receiver_id)

### 10. personal_access_tokens
**Description**: Laravel Sanctum personal access tokens.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| id                 | bigInteger (auto-increment) | No | - | Primary key |
| tokenable_type     | string            | No | - | Morphable model type |
| tokenable_id       | unsignedBigInteger| No | - | Morphable model ID |
| name               | text              | No | - | Token name |
| token              | string(64)        | No | - | Token hash |
| abilities          | text              | Yes | - | Token abilities |
| last_used_at       | timestamp         | Yes | - | Last used timestamp |
| expires_at         | timestamp         | Yes | - | Expiration timestamp |
| created_at         | timestamp         | Yes | - | Record creation timestamp |
| updated_at         | timestamp         | Yes | - | Record update timestamp |

**Relationships**:
- Polymorphic relationship with any model (tokenable)

### 11. password_reset_tokens
**Description**: Password reset tokens.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| email              | string            | No | - | Primary key (email) |
| token              | string            | No | - | Reset token |
| created_at         | timestamp         | Yes | - | Record creation timestamp |

**Relationships**: None

### 12. sessions
**Description**: User sessions.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| id                 | string            | No | - | Primary key |
| user_id            | unsignedInteger   | Yes | - | Foreign key to users (legacy) |
| ip_address         | string(45)        | Yes | - | IP address |
| user_agent         | text              | Yes | - | User agent string |
| payload            | longText          | No | - | Session payload |
| last_activity      | integer           | No | - | Last activity timestamp |

**Relationships**:
- Many-to-one with `users` (user_id) - Note: This may need updating post-migration

### 13. cache
**Description**: Application cache storage.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| key                | string            | No | - | Primary key |
| value              | mediumText        | No | - | Cached value |
| expiration         | integer           | No | - | Expiration timestamp |

**Relationships**: None

### 14. cache_locks
**Description**: Cache locks for atomic operations.

| Attribute          | Data Type          | Nullable | Default | Description |
|--------------------|--------------------|----------|---------|-------------|
| key                | string            | No | - | Primary key |
| owner              | string            | No | - | Lock owner |
| expiration         | integer           | No | - | Expiration timestamp |

**Relationships**: None

## Entity Relationship Diagram (ERD) Summary

```
borrowers (1) -- (*) request_item
borrowers (1) -- (*) biddings
borrowers (1) -- (*) payments
borrowers (1) -- (*) messages (sender/receiver)
borrowers (1) -- (*) requested_unlisted_items

owners (1) -- (*) items
owners (1) -- (*) payments

categories (1) -- (*) items

items (1) -- (*) request_item
items (1) -- (*) biddings
items (1) -- (*) payments

request_item (1) -- (*) payments

requested_unlisted_items (1) -- (*) payments
```

## Notes
- All foreign keys use `onDelete('cascade')` unless specified otherwise (payments use `set null` for some optional relationships).
- Primary keys are auto-incrementing unsigned integers.
- Timestamps follow Laravel conventions.
- The schema supports a peer-to-peer borrowing/lending platform with bidding and payment features.
