#version 150
uniform sampler2DRect values;
uniform sampler2DRect other;
out vec4 color;
void main() {
    color = vec4(texture(values, vec2(0.5)).r, texture(other, vec2(0.5)).g, texture(values, vec2(1.5, 0.5)).r / 400.0, 1.0);
}
