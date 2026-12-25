

function notFound(req, res) {
  res.status(404).json({
    success: false,
    statusCode: 404,
    errorCode: 'ROUTE_NOT_FOUND',
    message: 'Route not found',
    path: req.originalUrl,
  });
}

export default notFound;