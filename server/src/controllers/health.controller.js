// Handles a request that checks whether the backend is running.
function getHealth(req, res) {
  res.status(200).json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
}

export default getHealth;