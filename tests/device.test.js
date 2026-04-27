jest.mock('../src/models/Device');
jest.mock('../src/models/SensorReading');

const request       = require('supertest');
const app           = require('../src/app');
const Device        = require('../src/models/Device');
const SensorReading = require('../src/models/SensorReading');
const jwt           = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret';

// generate a valid token for a fake user
const token  = jwt.sign({ id: 'user123', email: 'user@test.com' }, 'test-secret');
const authHeader = `Bearer ${token}`;

afterEach(() => jest.clearAllMocks());

// get /devices

describe('GET /devices', () => {
  it('returns 401 with no token', async () => {
    const res = await request(app).get('/devices');
    expect(res.statusCode).toBe(401);
  });

  it('returns list of devices for authenticated user', async () => {
    Device.find.mockReturnValue({
      select: () => ({ sort: () => ({ lean: () => Promise.resolve([{ label: 'dev1', name: 'Device 1' }]) }) }),
    });
    const res = await request(app).get('/devices').set('Authorization', authHeader);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].label).toBe('dev1');
  });
});

// post /devices

describe('POST /devices', () => {
  it('returns 401 with no token', async () => {
    const res = await request(app).post('/devices').send({ label: 'dev1', name: 'Device 1', ubidotsToken: 'tok' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 when fields are missing', async () => {
    const res = await request(app)
      .post('/devices')
      .set('Authorization', authHeader)
      .send({ label: 'dev1' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('label, name, and ubidotsToken are required');
  });

  it('returns 201 on successful device creation', async () => {
    Device.create.mockResolvedValue({ label: 'dev1', name: 'Device 1' });
    const res = await request(app)
      .post('/devices')
      .set('Authorization', authHeader)
      .send({ label: 'dev1', name: 'Device 1', ubidotsToken: 'tok123' });
    expect(res.statusCode).toBe(201);
    expect(res.body.label).toBe('dev1');
  });

  it('returns 409 when device label already exists', async () => {
    Device.create.mockRejectedValue({ code: 11000 });
    const res = await request(app)
      .post('/devices')
      .set('Authorization', authHeader)
      .send({ label: 'dev1', name: 'Device 1', ubidotsToken: 'tok123' });
    expect(res.statusCode).toBe(409);
  });
});

// delete /devices/:label

describe('DELETE /devices/:label', () => {
  it('returns 401 with no token', async () => {
    const res = await request(app).delete('/devices/dev1');
    expect(res.statusCode).toBe(401);
  });

  it('returns 404 when device not found', async () => {
    Device.findOneAndDelete.mockResolvedValue(null);
    const res = await request(app)
      .delete('/devices/dev1')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(404);
  });

  it('returns 200 and removes readings on success', async () => {
    Device.findOneAndDelete.mockResolvedValue({ label: 'dev1' });
    SensorReading.deleteMany.mockResolvedValue({ deletedCount: 5 });
    const res = await request(app)
      .delete('/devices/dev1')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(200);
    expect(res.body.readingsRemoved).toBe(5);
  });
});

// put /devices/:label

describe('PUT /devices/:label', () => {
  it('returns 400 when no fields provided', async () => {
    const res = await request(app)
      .put('/devices/dev1')
      .set('Authorization', authHeader)
      .send({});
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 when device not found', async () => {
    Device.findOneAndUpdate.mockResolvedValue(null);
    const res = await request(app)
      .put('/devices/dev1')
      .set('Authorization', authHeader)
      .send({ name: 'Updated Name' });
    expect(res.statusCode).toBe(404);
  });

  it('returns 200 with updated device', async () => {
    Device.findOneAndUpdate.mockResolvedValue({ label: 'dev1', name: 'Updated Name' });
    const res = await request(app)
      .put('/devices/dev1')
      .set('Authorization', authHeader)
      .send({ name: 'Updated Name' });
    expect(res.statusCode).toBe(200);
    expect(res.body.name).toBe('Updated Name');
  });
});
