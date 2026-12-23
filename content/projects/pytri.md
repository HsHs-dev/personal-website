---
featured: 3
card: triangle
---

A graphics card fills triangles without being asked. I wanted to do it by hand: one triangle, turning, with every pixel decided in Python. No drawing functions.

## Three weights for every pixel

Any point in a triangle is a mix of its three corners. The mix answers two questions at once. If no weight is negative, the pixel is inside. And the same three numbers are its colour.

![Drag the point.](figure:triangle)

## Moving

Turn the corners with a little sine and cosine, and fill it again for the next frame.

![A red, green and blue triangle rotating on a black window](/work/pytri/triangle.webp)
