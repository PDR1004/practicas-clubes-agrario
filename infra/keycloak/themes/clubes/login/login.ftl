<#import "template.ftl" as layout>
<#import "passkeys.ftl" as passkeys>
<#import "social-providers.ftl" as identityProviders>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password') displayInfo=realm.password && realm.registrationAllowed && !registrationDisabled??; section>
<!-- template: login.ftl (tema clubes) -->

    <#if section = "header">
        ${msg("loginAccountTitle")}
    <#elseif section = "form">
        <#assign fieldError = messagesPerField.getFirstError('username','password') />
        <#assign usernameLabel>
            <#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if>
        </#assign>
        <#assign passwordError = usernameHidden?? && fieldError?has_content />
        <div id="kc-form">
          <div id="kc-form-wrapper">
            <#if realm.password>
                <form id="kc-form-login" action="${url.loginAction}" method="post" novalidate="novalidate">
                    <#if !usernameHidden??>
                        <div class="form-field">
                            <label for="username">${usernameLabel}</label>
                            <div class="input-wrap<#if fieldError?has_content> input-error</#if>">
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/>
                                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                                </svg>
                                <input id="username" name="username" value="${login.username!''}" type="text"
                                       autocomplete="${(enableWebAuthnConditionalUI?has_content)?then('username webauthn', 'username')}"
                                       autofocus aria-invalid="<#if fieldError?has_content>true<#else>false</#if>"
                                       placeholder="nombre@club.com" />
                            </div>
                            <div id="input-error-container-username" class="field-error" aria-live="polite">
                                <#if fieldError?has_content>
                                    <span class="kc-feedback-text" id="input-error-username">${fieldError}</span>
                                </#if>
                            </div>
                        </div>
                    </#if>
                    <div class="form-field">
                        <label for="password">${msg("password")}</label>
                        <div class="input-wrap<#if passwordError> input-error</#if>">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <circle cx="12" cy="16" r="1"/>
                                <rect x="3" y="10" width="18" height="12" rx="2"/>
                                <path d="M7 10V7a5 5 0 0 1 10 0v3"/>
                            </svg>
                            <input id="password" name="password" type="password" autocomplete="current-password"
                                   <#if usernameHidden??>autofocus</#if>
                                   aria-invalid="<#if passwordError>true<#else>false</#if>"
                                   placeholder="••••••••" />
                            <button class="password-toggle" type="button" id="password-show-password"
                                    aria-label="${msg('showPassword')}" aria-pressed="false" aria-controls="password"
                                    data-clubes-password-toggle
                                    data-label-show="${msg('showPassword')}" data-label-hide="${msg('hidePassword')}">
                                <svg class="password-eye password-eye-show" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/>
                                    <circle cx="12" cy="12" r="3"/>
                                </svg>
                                <svg class="password-eye password-eye-hide" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/>
                                    <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/>
                                    <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/>
                                    <path d="m2 2 20 20"/>
                                </svg>
                            </button>
                        </div>
                        <div id="input-error-container-password" class="field-error" aria-live="polite">
                            <#if passwordError>
                                <span class="kc-feedback-text" id="input-error-password">${fieldError}</span>
                            </#if>
                        </div>
                    </div>
                    <#if (realm.rememberMe && !usernameHidden??) || realm.resetPasswordAllowed>
                        <div class="form-options">
                            <#if realm.rememberMe && !usernameHidden??>
                                <label class="remember" for="rememberMe">
                                    <input type="checkbox" id="rememberMe" name="rememberMe" <#if login.rememberMe??>checked</#if> />
                                    <span>${msg("rememberMe")}</span>
                                </label>
                            </#if>
                            <#if realm.resetPasswordAllowed>
                                <a class="text-button" href="${url.loginResetCredentialsUrl}">${msg("doForgotPassword")}</a>
                            </#if>
                        </div>
                    </#if>
                    <input type="hidden" id="id-hidden-input" name="credentialId" <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>/>
                    <button class="submit-button" name="login" id="kc-login" type="submit">
                        <span>${msg("doLogIn")}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M5 12h14"/>
                            <path d="m12 5 7 7-7 7"/>
                        </svg>
                    </button>
                </form>
            </#if>
            </div>
        </div>
        <@passkeys.conditionalUIData />
    <#elseif section = "socialProviders" >
        <#if realm.password && social.providers?? && social.providers?has_content>
            <@identityProviders.show social=social/>
        </#if>
    <#elseif section = "info" >
        <#if realm.password && realm.registrationAllowed && !registrationDisabled??>
            <div id="kc-registration-container">
                <div id="kc-registration">
                    <span>${msg("noAccount")} <a href="${url.registrationUrl}">${msg("doRegister")}</a></span>
                </div>
            </div>
        </#if>
    </#if>

</@layout.registrationLayout>
