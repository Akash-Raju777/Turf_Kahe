package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

/**
 * Caps the bytes a request may send before Spring reads the body.
 *
 * <p>Tomcat limits form posts, not JSON bodies, so this filter is the real
 * limit for the API. It runs before Spring Security and before any JSON
 * parsing, reads at most {@code max + 1} bytes, and answers 413 in the same
 * {@code {code,message}} shape as every other refusal. The body is then
 * replayed to the rest of the chain from memory.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RequestSizeFilter implements Filter {
    private final int maxBytes;

    RequestSizeFilter(@Value("${turf.max-request-bytes:262144}") int maxBytes) {
        this.maxBytes = maxBytes;
    }

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
        throws IOException, ServletException {
        if (!(request instanceof HttpServletRequest http) || !(response instanceof HttpServletResponse out)) {
            chain.doFilter(request, response);
            return;
        }
        if (http.getContentLengthLong() > maxBytes) {
            reject(out);
            return;
        }
        byte[] body = read(http);
        if (body == null) {
            reject(out);
            return;
        }
        chain.doFilter(new CachedBody(http, body), response);
    }

    /** Returns the body, or null when it is larger than the limit. */
    private byte[] read(HttpServletRequest request) throws IOException {
        try (ServletInputStream input = request.getInputStream()) {
            ByteArrayOutputStream buffer = new ByteArrayOutputStream(Math.min(maxBytes, 8192));
            byte[] chunk = new byte[8192];
            int total = 0;
            int read;
            while ((read = input.read(chunk)) != -1) {
                total += read;
                if (total > maxBytes) return null;
                buffer.write(chunk, 0, read);
            }
            return buffer.toByteArray();
        }
    }

    private void reject(HttpServletResponse response) throws IOException {
        response.setStatus(413);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(object("code", "PAYLOAD_TOO_LARGE",
            "message", "The request body is too large.").toString());
    }

    /** Replays the buffered body so the controller sees a normal request. */
    private static final class CachedBody extends HttpServletRequestWrapper {
        private final byte[] body;

        CachedBody(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream source = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override
                public int read() {
                    return source.read();
                }

                @Override
                public int read(byte[] target, int offset, int length) {
                    return source.read(target, offset, length);
                }

                @Override
                public boolean isFinished() {
                    return source.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener listener) {
                    throw new UnsupportedOperationException("Asynchronous reads are not used.");
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }

        @Override
        public int getContentLength() {
            return body.length;
        }

        @Override
        public long getContentLengthLong() {
            return body.length;
        }
    }
}
