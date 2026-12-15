import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const DESCRIPTION = `
REST API for the online grocery store (catalog, cart, checkout, orders, branches, promo banners).

### Quick start
1. **Log in** — \`POST /api/auth/login\` with the seeded admin \`+998900000000\` / \`admin123\`,
   or register a customer with \`POST /api/auth/register\`.
2. Copy \`accessToken\` from the response, press **Authorize** (top right) and paste it.
   The token is remembered after a page reload.
3. Try the flow: \`GET /products\` → \`POST /cart/items\` → \`POST /addresses\` → \`POST /orders\`.

### Conventions
- **Prices** are whole numbers in **soʻm**. For \`unit: kg\` products the price is per kilogram and quantity may be fractional (\`1.5\`).
- **Names** are \`{ uz, ru, en }\` objects — the frontend picks the language.
- **Lists** return \`{ items, meta: { page, limit, total, totalPages } }\`. Use \`?page=\` and \`?limit=\` (max 100).
- **Errors** always look like \`{ statusCode, error, message, path, timestamp }\`; \`message\` is an array for validation errors.
- Endpoints marked **[Admin]** need a token of a user with \`role: admin\`.
`;

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Korzinka Online Store API')
    .setDescription(DESCRIPTION)
    .setVersion('1.0.0')
    .addServer('http://localhost:' + (process.env.PORT ?? 3000), 'Local')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Paste accessToken from /auth/login' }, 'JWT')
    .addTag('Auth', 'Register and log in (JWT)')
    .addTag('Users', 'Profile; user management for admins')
    .addTag('Addresses', 'Customer delivery addresses')
    .addTag('Categories', 'Catalog tree (multilingual)')
    .addTag('Brands', 'Product brands')
    .addTag('Products', 'Catalog: search, filters, sorting, discounts')
    .addTag('Reviews', 'Product ratings and comments')
    .addTag('Favorites', 'Liked products')
    .addTag('Cart', 'Shopping cart with live totals')
    .addTag('Orders', 'Checkout, order history, admin order processing')
    .addTag('Stores', 'Branches: map, nearest, pickup points')
    .addTag('Banners', 'Home-page sliders and promotions')
    .addTag('Uploads', 'Image upload')
    .addTag('Health', 'Service status')
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey, methodKey) => `${controllerKey.replace('Controller', '')}_${methodKey}`,
  });

  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'Korzinka API — Swagger',
    jsonDocumentUrl: 'docs-json',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      displayRequestDuration: true,
      tagsSorter: 'alpha',
      operationsSorter: 'method',
      tryItOutEnabled: true,
    },
    customCss: `
      .swagger-ui .topbar { background: #d8232a; }
      .swagger-ui .topbar .download-url-wrapper { display: none; }
      .swagger-ui .info .title { color: #d8232a; }
    `,
  });
}
