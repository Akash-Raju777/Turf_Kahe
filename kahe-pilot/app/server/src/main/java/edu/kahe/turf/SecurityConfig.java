package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * One authorization rule set for the whole API.
 *
 * <p>The app is a bearer-token client, not a browser form client, so there is no
 * form login, no HTTP Basic, no CSRF token and no server-side HTTP session. Every
 * request carries a signed token that names a session row; the role and the
 * blocked flag are read from the database on each request, so a demoted or
 * paused account loses access at once.
 *
 * <p>Deny by default: a route that is not listed here is refused. Public routes
 * are read-only catalogue/auth entry points. Student routes require the STUDENT
 * role; staff routes require ADMIN. A missing or invalid token gives 401, a
 * wrong role gives 403, and both bodies keep the {@code {code,message}} shape
 * the app already understands.
 *
 * <p>The controllers keep their own {@code Accounts.require(...)} call. That is
 * deliberate: it re-checks the role against the row loaded for the request and
 * enforces the unverified-email rule, so neither layer alone is the only gate.
 */
@Configuration
@EnableWebSecurity
class SecurityConfig {
    /** Set when a bearer token was sent but is expired, forged, revoked or belongs to a paused account. */
    private static final String INVALID_TOKEN = "turf.invalid-token";

    private final Accounts accounts;

    SecurityConfig(Accounts accounts) {
        this.accounts = accounts;
    }

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        http
            // No cookies are used for API authorization. The guest and onboarding
            // cookies are public preferences only, so CSRF cannot change data.
            .csrf(AbstractHttpConfigurer::disable)
            .cors(Customizer.withDefaults())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .requestCache(AbstractHttpConfigurer::disable)
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint(unauthorized())
                .accessDeniedHandler(forbidden()))
            .authorizeHttpRequests(auth -> auth
                // Public auth entry points. Login and registration must be open.
                .requestMatchers(HttpMethod.POST,
                    "/api/auth/login", "/api/auth/test-admin", "/api/auth/register",
                    "/api/auth/google", "/api/auth/guest", "/api/auth/logout").permitAll()
                // Session and identity probes answer safely without a token.
                .requestMatchers(HttpMethod.GET, "/api/auth/session", "/api/auth/current-user").permitAll()
                // Public read-only catalogue: turfs, slots, taken slots, settings, blocks.
                .requestMatchers(HttpMethod.GET,
                    "/api/turfs", "/api/turfs/**", "/api/booking-settings", "/api/blocks").permitAll()
                // Public preferences are cookies, not accounts.
                .requestMatchers("/api/preferences/**").permitAll()
                // Health/info are controlled by Spring Boot's exposure list, not by auth.
                // This keeps an unexposed endpoint a 404 instead of turning it into a 401.
                .requestMatchers("/actuator/**", "/error").permitAll()
                // Staff area.
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                // Student booking area. Mutations and own-record reads need the student role.
                .requestMatchers(HttpMethod.GET, "/api/bookings", "/api/bookings/**").hasRole("STUDENT")
                .requestMatchers(HttpMethod.POST, "/api/bookings", "/api/bookings/*/cancel").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, "/api/notifications").hasRole("STUDENT")
                .requestMatchers(HttpMethod.POST, "/api/notifications/*/read").hasRole("STUDENT")
                // Signed-in account area (student or admin).
                .requestMatchers("/api/auth/profile", "/api/auth/password", "/api/auth/logout-all",
                    "/api/auth/verification/**").authenticated()
                // Anything not listed above is refused. New endpoints must be added here.
                .anyRequest().denyAll())
            .addFilterBefore(bearerFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    /**
     * Turns a valid bearer token into a Spring Security authentication. An
     * invalid token does not authenticate and does not stop a public request;
     * it only marks the request, so a protected route can answer INVALID_SESSION
     * while the catalogue keeps working for a device with a stale token.
     */
    private OncePerRequestFilter bearerFilter() {
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                FilterChain chain) throws ServletException, IOException {
                String token = bearerToken(request);
                if (token != null) {
                    ObjectNode user = accounts.user(token);
                    if (user == null) {
                        request.setAttribute(INVALID_TOKEN, Boolean.TRUE);
                    } else {
                        String role = user.path("role").asText("student").toUpperCase(Locale.ROOT);
                        var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role));
                        var authentication = new UsernamePasswordAuthenticationToken(
                            user.path("id").asText(), null, authorities);
                        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContext context = SecurityContextHolder.createEmptyContext();
                        context.setAuthentication(authentication);
                        SecurityContextHolder.setContext(context);
                    }
                }
                chain.doFilter(request, response);
            }
        };
    }

    /** 401. INVALID_SESSION when a token was sent, AUTH_REQUIRED when none was. */
    private AuthenticationEntryPoint unauthorized() {
        return (request, response, error) -> write(response, 401,
            object("code", Boolean.TRUE.equals(request.getAttribute(INVALID_TOKEN)) ? "INVALID_SESSION" : "AUTH_REQUIRED",
                "message", Boolean.TRUE.equals(request.getAttribute(INVALID_TOKEN))
                    ? "Please sign in again." : "Please sign in."));
    }

    /** 403. The token is valid but the role cannot use this route. */
    private AccessDeniedHandler forbidden() {
        return (request, response, error) -> write(response, 403,
            object("code", "FORBIDDEN", "message", "You do not have access to this action."));
    }

    private static void write(HttpServletResponse response, int status, ObjectNode body) throws IOException {
        response.setStatus(status);
        response.setCharacterEncoding("UTF-8");
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(body.toString());
    }

    private static String bearerToken(HttpServletRequest request) {
        String authorization = request.getHeader("Authorization");
        return authorization != null && authorization.startsWith("Bearer ") ? authorization.substring(7) : null;
    }
}
