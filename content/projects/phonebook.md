An address book with every layer in place: a page to use it, a REST API behind it, and a MongoDB database behind that. The server also serves the page.

## Five things to ask for

- **GET /api/persons**: everybody.
- **GET /api/persons/:id**: one person.
- **POST /api/persons**: add somebody. A missing name or number is turned away with a reason.
- **PUT /api/persons/:id**: change them.
- **DELETE /api/persons/:id**: take them out.
