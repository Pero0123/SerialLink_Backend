jest.mock('../src/models/SensorReading');
jest.mock('../src/models/Device');

const request       = require('supertest');
const app           = require('../src/app');
const SensorReading = require('../src/models/SensorReading');
const Device        = require('../src/models/Device');
const jwt           = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-secret';

const token     = jwt.sign({ id: 'user123', email: 'user@test.com' }, 'test-secret');
const authHeader = `Bearer ${token}`;

// helpers for chained mongoose mocks
const mockFindChain = (data) => ({
  select: () => ({ sort: () => ({ limit: () => ({ lean: () => Promise.resolve(data) }) }) }),
});

const mockFindOneChain = (data) => ({
  select: () => ({ sort: () => ({ lean: () => Promise.resolve(data) }) }),
});

afterEach(() => jest.clearAllMocks());

// get /readings

describe('GET /readings', () => {
  it('returns 401 with no token', async () => {
    const res = await request(app).get('/readings');
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 when device param is missing', async () => {
    const res = await request(app).get('/readings').set('Authorization', authHeader);
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('"device" query param is required');
  });

  it('returns 403 when user does not own the device', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });
    const res = await request(app)
      .get('/readings?device=seriallink')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(403);
  });

  it('returns 200 with readings for owned device', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve({ label: 'seriallink' }) });
    SensorReading.find.mockReturnValue(mockFindChain([
      { variable: 'return_z1', value: 5.2, timestamp: new Date() },
    ]));
    const res = await request(app)
      .get('/readings?device=seriallink')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].variable).toBe('return_z1');
  });

  it('returns 400 for invalid from date', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve({ label: 'seriallink' }) });
    const res = await request(app)
      .get('/readings?device=seriallink&from=not-a-date')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('Invalid "from" date');
  });
});

// get /readings/latest

describe('GET /readings/latest', () => {
  it('returns 400 when device param is missing', async () => {
    const res = await request(app).get('/readings/latest').set('Authorization', authHeader);
    expect(res.statusCode).toBe(400);
  });

  it('returns 403 when user does not own the device', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });
    const res = await request(app)
      .get('/readings/latest?device=seriallink')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(403);
  });

  it('returns 200 with latest reading per variable', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve({ label: 'seriallink' }) });
    SensorReading.distinct.mockResolvedValue(['return_z1', 'ambient']);
    SensorReading.findOne.mockReturnValue(mockFindOneChain({ value: 5.2, timestamp: new Date() }));
    const res = await request(app)
      .get('/readings/latest?device=seriallink')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('return_z1');
    expect(res.body).toHaveProperty('ambient');
  });
});

// get /readings/variables

describe('GET /readings/variables', () => {
  it('returns 400 when device param is missing', async () => {
    const res = await request(app).get('/readings/variables').set('Authorization', authHeader);
    expect(res.statusCode).toBe(400);
  });

  it('returns 403 when user does not own the device', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });
    const res = await request(app)
      .get('/readings/variables?device=seriallink')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(403);
  });

  it('returns 200 with list of variables', async () => {
    Device.findOne.mockReturnValue({ lean: () => Promise.resolve({ label: 'seriallink' }) });
    SensorReading.distinct.mockResolvedValue(['return_z1', 'ambient', 'discharge_z1']);
    const res = await request(app)
      .get('/readings/variables?device=seriallink')
      .set('Authorization', authHeader);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('return_z1');
    expect(res.body).toHaveLength(3);
  });
});
